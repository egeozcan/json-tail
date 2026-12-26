package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/gorilla/websocket"
)

func newTestServer(t *testing.T) (*server, *httptest.Server) {
	t.Helper()
	srv := newServer(true)
	static := fstest.MapFS{"index.html": {Data: []byte("<html>json-tail</html>")}}
	ts := httptest.NewServer(srv.handler(static))
	t.Cleanup(func() {
		ts.Close()
		srv.stopAll()
	})
	return srv, ts
}

func dial(t *testing.T, ts *httptest.Server, path string) *websocket.Conn {
	t.Helper()
	conn, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(ts.URL, "http")+path, nil)
	if err != nil {
		t.Fatalf("dial %s: %v", path, err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	return conn
}

func post(t *testing.T, ts *httptest.Server, path, body string) *http.Response {
	t.Helper()
	resp, err := http.Post(ts.URL+path, "application/json", strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	return resp
}

func readJSON[T any](t *testing.T, conn *websocket.Conn) T {
	t.Helper()
	var v T
	_ = conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	if err := conn.ReadJSON(&v); err != nil {
		t.Fatalf("reading websocket: %v", err)
	}
	return v
}

func TestServesStaticFiles(t *testing.T) {
	_, ts := newTestServer(t)

	resp, err := http.Get(ts.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
}

func TestTailsFileAndStreamsLines(t *testing.T) {
	_, ts := newTestServer(t)
	path := filepath.Join(t.TempDir(), "app.log")
	if err := os.WriteFile(path, []byte(`{"level":"info"}`+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	logs := dial(t, ts, "/tail")
	files := dial(t, ts, "/state")
	if got := readJSON[[]string](t, files); len(got) != 0 {
		t.Fatalf("initial files = %v, want none", got)
	}

	if resp := post(t, ts, "/addFile", `{"path":`+quote(path)+`}`); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("addFile status = %d", resp.StatusCode)
	}
	if got := readJSON[[]string](t, files); len(got) != 1 || got[0] != path {
		t.Fatalf("files = %v, want [%s]", got, path)
	}

	msg := readJSON[message](t, logs)
	if msg.Text != `{"level":"info"}` || msg.FilePath != path || msg.ID == "" || msg.Date.IsZero() {
		t.Fatalf("unexpected message %+v", msg)
	}

	if resp := post(t, ts, "/addFile", `{"path":`+quote(path)+`}`); resp.StatusCode != http.StatusConflict {
		t.Fatalf("second addFile status = %d, want 409", resp.StatusCode)
	}

	if resp := post(t, ts, "/removeFile", `{"path":`+quote(path)+`}`); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("removeFile status = %d", resp.StatusCode)
	}
	if got := readJSON[[]string](t, files); len(got) != 0 {
		t.Fatalf("files after remove = %v, want none", got)
	}
}

func TestNewClientsReceiveBacklog(t *testing.T) {
	_, ts := newTestServer(t)

	post(t, ts, "/log", `{"data":"first"}`)
	post(t, ts, "/log", `{"data":"second"}`)

	logs := dial(t, ts, "/tail")
	if got := readJSON[message](t, logs).Text; got != "first" {
		t.Fatalf("first message = %q", got)
	}
	if got := readJSON[message](t, logs).Text; got != "second" {
		t.Fatalf("second message = %q", got)
	}
}

func TestDownloadOriginalRecord(t *testing.T) {
	for _, tt := range []struct {
		name, source, contentType, filename string
	}{
		{"JSON", "  {\"id\":12345678901234567890}  ", "application/json", "log.json"},
		{"YAML", "# café\nlevel: info\nmsg: |\n  a\n  b\n", "text/plain; charset=utf-8", "log.txt"},
		{"JSON5", "{name:'Ada',}", "text/plain; charset=utf-8", "log.txt"},
		{"text", "<p>text</p>", "text/plain; charset=utf-8", "log.txt"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			_, ts := newTestServer(t)
			logs := dial(t, ts, "/tail")
			payload, err := json.Marshal(map[string]string{"data": tt.source})
			if err != nil {
				t.Fatal(err)
			}
			if resp := post(t, ts, "/log", string(payload)); resp.StatusCode != http.StatusNoContent {
				t.Fatalf("upload status = %d", resp.StatusCode)
			}
			msg := readJSON[message](t, logs)
			if msg.Text != tt.source {
				t.Fatalf("streamed %q, want %q", msg.Text, tt.source)
			}
			resp, err := http.Get(ts.URL + "/download?logId=" + msg.ID)
			if err != nil {
				t.Fatal(err)
			}
			defer resp.Body.Close()
			if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Type") != tt.contentType ||
				resp.Header.Get("X-Content-Type-Options") != "nosniff" ||
				resp.Header.Get("Content-Disposition") != `attachment; filename="`+tt.filename+`"` {
				t.Fatalf("download: %s, headers %v", resp.Status, resp.Header)
			}
			got, err := io.ReadAll(resp.Body)
			if err != nil || string(got) != tt.source {
				t.Fatalf("downloaded %q, want %q, err = %v", got, tt.source, err)
			}
		})
	}
}

func TestDownloadAndDelete(t *testing.T) {
	srv, ts := newTestServer(t)
	post(t, ts, "/log", `{"data":"{\"a\":1}"}`)
	id := srv.messages[0].ID

	resp, err := http.Get(ts.URL + "/download?logId=" + id)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Type") != "application/json" {
		t.Fatalf("download: status %d, type %q", resp.StatusCode, resp.Header.Get("Content-Type"))
	}

	if resp := post(t, ts, "/delete", `{"id":"`+id+`"}`); resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete status = %d", resp.StatusCode)
	}
	if resp := post(t, ts, "/delete", `{"id":"`+id+`"}`); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("second delete status = %d, want 404", resp.StatusCode)
	}

	resp, err = http.Get(ts.URL + "/download?logId=" + id)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("download after delete status = %d, want 404", resp.StatusCode)
	}
}

func TestRejectsBadRequests(t *testing.T) {
	_, ts := newTestServer(t)

	cases := map[string]struct {
		path, body string
		want       int
	}{
		"invalid JSON":        {"/addFile", `{`, http.StatusBadRequest},
		"missing path":        {"/addFile", `{}`, http.StatusBadRequest},
		"missing file":        {"/addFile", `{"path":"/does/not/exist.log"}`, http.StatusUnprocessableEntity},
		"remove not tailed":   {"/removeFile", `{"path":"/nope"}`, http.StatusNotFound},
		"delete missing id":   {"/delete", `{}`, http.StatusBadRequest},
		"delete unknown log":  {"/delete", `{"id":"nope"}`, http.StatusNotFound},
		"remove invalid JSON": {"/removeFile", `nope`, http.StatusBadRequest},
		"remove missing path": {"/removeFile", `{}`, http.StatusBadRequest},
		"upload invalid JSON": {"/log", `nope`, http.StatusBadRequest},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			if resp := post(t, ts, tc.path, tc.body); resp.StatusCode != tc.want {
				t.Fatalf("status = %d, want %d", resp.StatusCode, tc.want)
			}
		})
	}
}

func TestRejectsCrossOriginRequests(t *testing.T) {
	_, ts := newTestServer(t)

	req, _ := http.NewRequest(http.MethodPost, ts.URL+"/addFile", strings.NewReader(`{"path":"/etc/hosts"}`))
	req.Header.Set("Content-Type", "text/plain")
	req.Header.Set("Origin", "https://evil.example")
	req.Header.Set("Sec-Fetch-Site", "cross-site")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-origin addFile status = %d, want 403", resp.StatusCode)
	}

	header := http.Header{"Origin": {"https://evil.example"}}
	_, wsResp, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(ts.URL, "http")+"/tail", header)
	if err == nil {
		t.Fatal("cross-origin websocket was accepted")
	}
	if wsResp == nil || wsResp.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-origin websocket response = %v, want 403", wsResp)
	}
}

func quote(s string) string {
	return `"` + strings.ReplaceAll(strings.ReplaceAll(s, `\`, `\\`), `"`, `\"`) + `"`
}
