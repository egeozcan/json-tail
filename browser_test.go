package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestBrowserCommand(t *testing.T) {
	const url = "http://127.0.0.1:8080"
	cases := map[string][]string{
		"darwin":  {"open", url},
		"windows": {"rundll32", "url.dll,FileProtocolHandler", url},
		"linux":   {"xdg-open", url},
		"freebsd": {"xdg-open", url},
	}
	for goos, want := range cases {
		if got := browserCommand(goos, url); !slices.Equal(got, want) {
			t.Errorf("browserCommand(%q) = %q, want %q", goos, got, want)
		}
	}
}

func TestOpenBrowserRunsTheOpener(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("uses a shell script as a fake opener")
	}

	// Put a fake opener first on PATH that records its arguments.
	dir := t.TempDir()
	out := filepath.Join(dir, "opened")
	name := browserCommand(runtime.GOOS, "")[0]
	script := "#!/bin/sh\necho \"$@\" > " + out + "\n"
	if err := os.WriteFile(filepath.Join(dir, name), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir)

	if err := openBrowser("http://localhost:1234"); err != nil {
		t.Fatal(err)
	}

	deadline := time.Now().Add(5 * time.Second)
	for {
		got, err := os.ReadFile(out)
		if err == nil && strings.TrimSpace(string(got)) == "http://localhost:1234" {
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("opener was not called with the URL (got %q, %v)", got, err)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func TestOpenBrowserFailsWithoutAnOpener(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	if err := openBrowser("http://localhost:1234"); err == nil {
		t.Fatal("expected an error when no opener is installed")
	}
}

// startRun runs the app with a fake browser opener and returns the URL it
// was asked to open, the URL it listens on, and a stop function.
func startRun(t *testing.T, opener func(string) error, args ...string) (opened <-chan string, listening string, stop func() error) {
	t.Helper()
	openedCh := make(chan string, 1)
	original := openURL
	openURL = func(url string) error {
		openedCh <- url
		return opener(url)
	}
	t.Cleanup(func() { openURL = original })

	ctx, cancel := context.WithCancel(context.Background())
	urls := make(chan string, 1)
	done := make(chan error, 1)
	go func() { done <- run(ctx, append([]string{"-port", "0"}, args...), func(u string) { urls <- u }) }()

	select {
	case listening = <-urls:
	case err := <-done:
		t.Fatalf("run exited early: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("server did not start")
	}

	return openedCh, listening, func() error {
		cancel()
		select {
		case err := <-done:
			return err
		case <-time.After(5 * time.Second):
			t.Fatal("run did not shut down")
			return nil
		}
	}
}

func TestRunOpensTheUIInABrowser(t *testing.T) {
	opened, url, stop := startRun(t, func(string) error { return nil })

	select {
	case got := <-opened:
		if got != url {
			t.Fatalf("opened %q, want %q", got, url)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("browser was not opened")
	}
	if err := stop(); err != nil {
		t.Fatal(err)
	}
}

func TestRunKeepsServingWhenNoBrowserOpens(t *testing.T) {
	opened, _, stop := startRun(t, func(string) error { return errors.New("no browser") })

	<-opened
	if err := stop(); err != nil {
		t.Fatalf("run failed because the browser did not open: %v", err)
	}
}

func TestRunDoesNotOpenABrowserWhenDisabled(t *testing.T) {
	opened, _, stop := startRun(t, func(string) error { return nil }, "-openBrowser=false")

	if err := stop(); err != nil {
		t.Fatal(err)
	}
	select {
	case url := <-opened:
		t.Fatalf("browser opened %q despite -openBrowser=false", url)
	default:
	}
}
