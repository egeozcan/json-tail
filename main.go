package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

//go:embed data/dist/*
var dataDir embed.FS

// fileList is a flag that can be given more than once.
type fileList []string

func (f *fileList) String() string     { return strings.Join(*f, ", ") }
func (f *fileList) Set(v string) error { *f = append(*f, v); return nil }

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	err := run(ctx, os.Args[1:], nil)
	if errors.Is(err, flag.ErrHelp) {
		return
	}
	if err != nil {
		slog.Error(err.Error())
		os.Exit(1)
	}
}

// run starts json-tail with the given command-line arguments and serves
// until ctx is cancelled. onListening, if set, is called with the UI's URL
// once the server accepts connections.
func run(ctx context.Context, args []string, onListening func(url string)) error {
	flags := flag.NewFlagSet("json-tail", flag.ContinueOnError)
	var files fileList
	flags.Var(&files, "file", "a file to tail (can be repeated)")
	host := flags.String("host", "localhost", "the interface to listen on; anything else exposes your files to the network")
	port := flags.String("port", "8080", "the port")
	usePolling := flags.Bool("usePolling", true, "use polling to detect changes")
	open := flags.Bool("openBrowser", true, "open the UI in the default browser")
	if err := flags.Parse(args); err != nil {
		return err
	}

	static, err := fs.Sub(dataDir, "data/dist")
	if err != nil {
		return err
	}

	srv := newServer(*usePolling)
	defer srv.stopAll()

	for _, f := range files {
		if err := srv.startTail(f); err != nil {
			return fmt.Errorf("tailing %s: %w", f, err)
		}
	}

	addr := net.JoinHostPort(*host, *port)
	listener, err := net.Listen("tcp", addr)
	if err != nil {
		return err
	}

	httpServer := &http.Server{
		Handler:           srv.handler(static),
		ReadHeaderTimeout: 10 * time.Second,
	}

	serveErr := make(chan error, 1)
	go func() { serveErr <- httpServer.Serve(listener) }()

	url := "http://" + listener.Addr().String()
	slog.Info("json-tail is running; press Ctrl+C to stop", "url", url, "usePolling", *usePolling)
	if onListening != nil {
		onListening(url)
	}

	if *open {
		if err := openBrowser(url); err != nil {
			slog.Warn("could not open a browser; open the URL yourself", "url", url, "err", err)
		}
	}

	select {
	case err := <-serveErr:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		slog.Info("shutting down")
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return httpServer.Shutdown(shutdownCtx)
}
