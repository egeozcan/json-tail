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
	if err := run(); err != nil {
		slog.Error(err.Error())
		os.Exit(1)
	}
}

func run() error {
	var files fileList
	flag.Var(&files, "file", "a file to tail (can be repeated)")
	host := flag.String("host", "localhost", "the interface to listen on; anything else exposes your files to the network")
	port := flag.String("port", "8080", "the port")
	usePolling := flag.Bool("usePolling", true, "use polling to detect changes")
	open := flag.Bool("openBrowser", true, "open the UI in the default browser")
	flag.Parse()

	static, err := fs.Sub(dataDir, "data/dist")
	if err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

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
