package main

import (
	"context"
	"errors"
	"flag"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestRunTailsFilesFromFlagsAndShutsDown(t *testing.T) {
	dir := t.TempDir()
	a, b := filepath.Join(dir, "a.log"), filepath.Join(dir, "b.log")
	for _, p := range []string{a, b} {
		if err := os.WriteFile(p, []byte("hello from "+filepath.Base(p)+"\n"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	urls := make(chan string, 1)
	done := make(chan error, 1)
	go func() {
		done <- run(ctx, []string{"-file", a, "-file", b, "-port", "0", "-openBrowser=false"},
			func(url string) { urls <- url })
	}()

	var url string
	select {
	case url = <-urls:
	case err := <-done:
		t.Fatalf("run exited early: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("server did not start")
	}

	conn, _, err := websocket.DefaultDialer.Dial("ws"+url[len("http"):]+"/state", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if files := readJSON[[]string](t, conn); len(files) != 2 || files[0] != a || files[1] != b {
		t.Fatalf("files = %v, want [%s %s]", files, a, b)
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run returned %v after shutdown", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not shut down")
	}
}

func TestRunFailsForMissingFile(t *testing.T) {
	err := run(context.Background(), []string{"-file", "/does/not/exist.log", "-port", "0", "-openBrowser=false"}, nil)
	if err == nil {
		t.Fatal("expected an error for a missing file")
	}
}

func TestRunRejectsUnknownFlags(t *testing.T) {
	err := run(context.Background(), []string{"-nope"}, nil)
	if err == nil || errors.Is(err, flag.ErrHelp) {
		t.Fatalf("err = %v, want a flag error", err)
	}
}
