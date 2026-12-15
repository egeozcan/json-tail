package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

// tailTestFile creates a log file with the given initial content, starts
// tailing it through the HTTP API and returns its path and a log socket.
func tailTestFile(t *testing.T, initial string) (string, *websocket.Conn) {
	t.Helper()
	_, ts := newTestServer(t)
	path := filepath.Join(t.TempDir(), "app.log")
	if err := os.WriteFile(path, []byte(initial), 0o644); err != nil {
		t.Fatal(err)
	}

	logs := dial(t, ts, "/tail")
	if resp := post(t, ts, "/addFile", `{"path":`+quote(path)+`}`); resp.StatusCode != 204 {
		t.Fatalf("addFile status = %d", resp.StatusCode)
	}
	return path, logs
}

// expectLines reads messages until it has seen want, in order, failing on
// any unexpected line.
func expectLines(t *testing.T, logs *websocket.Conn, want ...string) {
	t.Helper()
	for _, w := range want {
		if got := readJSON[message](t, logs).Text; got != w {
			t.Fatalf("got line %.80q, want %.80q", got, w)
		}
	}
}

func appendTo(t *testing.T, path, text string) {
	t.Helper()
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if _, err := f.WriteString(text); err != nil {
		t.Fatal(err)
	}
}

func TestFollowsAppendedLines(t *testing.T) {
	path, logs := tailTestFile(t, "one\n")
	expectLines(t, logs, "one")

	appendTo(t, path, "two\nthree\n")
	expectLines(t, logs, "two", "three")
}

func TestFollowsRotatedFile(t *testing.T) {
	path, logs := tailTestFile(t, "before rotation\n")
	expectLines(t, logs, "before rotation")

	// Rotate like logrotate does: move the file away and start a new one.
	if err := os.Rename(path, path+".1"); err != nil {
		t.Fatal(err)
	}
	time.Sleep(500 * time.Millisecond) // let the poller notice the file is gone
	if err := os.WriteFile(path, []byte("after rotation\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	expectLines(t, logs, "after rotation")
}

func TestFollowsTruncatedFile(t *testing.T) {
	path, logs := tailTestFile(t, "a fairly long first line\nand a second one\n")
	expectLines(t, logs, "a fairly long first line", "and a second one")

	// Truncate in place (copytruncate rotation), then log something shorter.
	if err := os.Truncate(path, 0); err != nil {
		t.Fatal(err)
	}
	time.Sleep(500 * time.Millisecond)
	appendTo(t, path, "fresh\n")

	expectLines(t, logs, "fresh")
}

func TestDeliversVeryLongLinesWhole(t *testing.T) {
	long := `{"blob":"` + strings.Repeat("x", 1<<20) + `"}`
	_, logs := tailTestFile(t, long+"\nshort\n")

	expectLines(t, logs, long, "short")
}

func TestManyClientsReceiveEveryLineInOrder(t *testing.T) {
	_, ts := newTestServer(t)
	path := filepath.Join(t.TempDir(), "busy.log")
	if err := os.WriteFile(path, nil, 0o644); err != nil {
		t.Fatal(err)
	}

	const clients, lines = 8, 200
	conns := make([]*websocket.Conn, clients)
	for i := range conns {
		conns[i] = dial(t, ts, "/tail")
	}
	if resp := post(t, ts, "/addFile", `{"path":`+quote(path)+`}`); resp.StatusCode != 204 {
		t.Fatalf("addFile status = %d", resp.StatusCode)
	}

	// Write lines while browsers are also uploading logs concurrently.
	var writers sync.WaitGroup
	writers.Go(func() {
		for i := range lines {
			appendTo(t, path, fmt.Sprintf("line %d\n", i))
		}
	})
	writers.Go(func() {
		for i := range 20 {
			post(t, ts, "/log", fmt.Sprintf(`{"data":"upload %d"}`, i))
		}
	})
	writers.Wait()

	var readers sync.WaitGroup
	for i, conn := range conns {
		readers.Go(func() {
			next := 0
			for received := 0; received < lines+20; received++ {
				var msg message
				_ = conn.SetReadDeadline(time.Now().Add(10 * time.Second))
				if err := conn.ReadJSON(&msg); err != nil {
					t.Errorf("client %d after %d messages: %v", i, received, err)
					return
				}
				if strings.HasPrefix(msg.Text, "upload") {
					continue
				}
				if want := fmt.Sprintf("line %d", next); msg.Text != want {
					t.Errorf("client %d got %q, want %q", i, msg.Text, want)
					return
				}
				next++
			}
		})
	}
	readers.Wait()
}
