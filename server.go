package main

import (
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"slices"
	"sync"

	"github.com/gorilla/websocket"
	"github.com/nxadm/tail"
)

// server holds all tailed files, received messages and connected browsers.
type server struct {
	usePolling bool

	mu          sync.Mutex
	messages    []*message
	tailers     map[string]*tail.Tail
	logClients  map[*client]struct{}
	fileClients map[*client]struct{}

	upgrader websocket.Upgrader
}

// client wraps a websocket connection; gorilla/websocket allows only one
// concurrent writer per connection.
type client struct {
	mu   sync.Mutex
	conn *websocket.Conn
}

func (c *client) send(v any) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.conn.WriteJSON(v)
}

func newServer(usePolling bool) *server {
	return &server{
		usePolling:  usePolling,
		tailers:     make(map[string]*tail.Tail),
		logClients:  make(map[*client]struct{}),
		fileClients: make(map[*client]struct{}),
		// The default CheckOrigin rejects cross-origin websocket requests, so
		// other websites cannot read the logs through the user's browser.
		upgrader: websocket.Upgrader{ReadBufferSize: 1024, WriteBufferSize: 1024},
	}
}

func (s *server) handler(static fs.FS) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /tail", s.handleLogSocket)
	mux.HandleFunc("GET /state", s.handleFileSocket)
	mux.HandleFunc("GET /download", s.handleDownload)
	mux.HandleFunc("POST /delete", s.handleDelete)
	mux.HandleFunc("POST /addFile", s.handleAddFile)
	mux.HandleFunc("POST /removeFile", s.handleRemoveFile)
	mux.HandleFunc("POST /log", s.handleUploadLog)
	mux.Handle("GET /", http.FileServerFS(static))

	// Reject state-changing requests that other websites send through the
	// user's browser (CSRF), e.g. asking us to tail an arbitrary file.
	return http.NewCrossOriginProtection().Handler(mux)
}

// broadcast stores msg and sends it to every connected log client.
func (s *server) broadcast(msg *message) {
	s.mu.Lock()
	s.messages = append(s.messages, msg)
	clients := mapKeys(s.logClients)
	s.mu.Unlock()

	for _, c := range clients {
		if err := c.send(msg); err != nil {
			slog.Debug("dropping log client", "err", err)
			_ = c.conn.Close()
		}
	}
}

func (s *server) tailedFiles() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	files := mapKeysSorted(s.tailers)
	return files
}

func (s *server) broadcastFiles() {
	s.mu.Lock()
	files := mapKeysSorted(s.tailers)
	clients := mapKeys(s.fileClients)
	s.mu.Unlock()

	for _, c := range clients {
		if err := c.send(files); err != nil {
			_ = c.conn.Close()
		}
	}
}

var errAlreadyTailing = errors.New("file is already being tailed")

// startTail begins following path and broadcasting every new line.
func (s *server) startTail(path string) error {
	s.mu.Lock()
	if _, ok := s.tailers[path]; ok {
		s.mu.Unlock()
		return errAlreadyTailing
	}

	t, err := tail.TailFile(path, tail.Config{
		Follow:    true,
		ReOpen:    true,
		MustExist: true,
		Poll:      s.usePolling,
		Logger:    tail.DiscardingLogger,
	})
	if err != nil {
		s.mu.Unlock()
		return err
	}
	s.tailers[path] = t
	s.mu.Unlock()

	slog.Info("tailing file", "path", path)
	go func() {
		for line := range t.Lines {
			if line.Err != nil {
				slog.Warn("reading file", "path", path, "err", line.Err)
				continue
			}
			s.broadcast(newMessage(line.Text, path))
		}
	}()

	s.broadcastFiles()
	return nil
}

// stopTail stops following path; it reports whether path was being tailed.
func (s *server) stopTail(path string) bool {
	s.mu.Lock()
	t, ok := s.tailers[path]
	delete(s.tailers, path)
	s.mu.Unlock()

	if !ok {
		return false
	}

	if err := t.Stop(); err != nil {
		slog.Warn("stopping tail", "path", path, "err", err)
	}
	t.Cleanup()
	slog.Info("stopped tailing file", "path", path)

	s.broadcastFiles()
	return true
}

func (s *server) stopAll() {
	for _, path := range s.tailedFiles() {
		s.stopTail(path)
	}
}

// serveSocket upgrades the request, registers the client in set, runs
// onConnect and keeps the connection until the browser goes away.
func (s *server) serveSocket(w http.ResponseWriter, r *http.Request, set map[*client]struct{}, onConnect func(*client) error) {
	conn, err := s.upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Warn("websocket upgrade failed", "err", err)
		return
	}
	c := &client{conn: conn}

	// Register before sending the backlog so no message is lost; any message
	// broadcast meanwhile may arrive twice, which the browser tolerates.
	s.mu.Lock()
	set[c] = struct{}{}
	s.mu.Unlock()

	defer func() {
		s.mu.Lock()
		delete(set, c)
		s.mu.Unlock()
		_ = conn.Close()
	}()

	if err := onConnect(c); err != nil {
		return
	}

	// Read until the connection closes; this also handles control frames.
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			return
		}
	}
}

func (s *server) handleLogSocket(w http.ResponseWriter, r *http.Request) {
	s.serveSocket(w, r, s.logClients, func(c *client) error {
		s.mu.Lock()
		backlog := slices.Clone(s.messages)
		s.mu.Unlock()

		for _, msg := range backlog {
			if err := c.send(msg); err != nil {
				return err
			}
		}
		return nil
	})
}

func (s *server) handleFileSocket(w http.ResponseWriter, r *http.Request) {
	s.serveSocket(w, r, s.fileClients, func(c *client) error {
		return c.send(s.tailedFiles())
	})
}

func (s *server) handleDownload(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("logId")
	if id == "" {
		http.Error(w, "missing logId", http.StatusBadRequest)
		return
	}

	s.mu.Lock()
	idx := slices.IndexFunc(s.messages, func(m *message) bool { return m.ID == id })
	var text string
	if idx >= 0 {
		text = s.messages[idx].Text
	}
	s.mu.Unlock()

	if idx < 0 {
		http.Error(w, "log not found", http.StatusNotFound)
		return
	}

	// Send the exact record, independent of how the browser interpreted it.
	body := []byte(text)
	if json.Valid(body) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Content-Disposition", `attachment; filename="log.json"`)
	} else {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="log.txt"`)
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, _ = w.Write(body)
}

func (s *server) handleDelete(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID string `json:"id"`
	}
	if !decodeJSON(w, r, &req) || !require(w, req.ID, "id") {
		return
	}

	s.mu.Lock()
	before := len(s.messages)
	s.messages = slices.DeleteFunc(s.messages, func(m *message) bool { return m.ID == req.ID })
	deleted := len(s.messages) < before
	s.mu.Unlock()

	if !deleted {
		http.Error(w, "log not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) handleAddFile(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path string `json:"path"`
	}
	if !decodeJSON(w, r, &req) || !require(w, req.Path, "path") {
		return
	}

	switch err := s.startTail(req.Path); {
	case errors.Is(err, errAlreadyTailing):
		http.Error(w, err.Error(), http.StatusConflict)
	case err != nil:
		slog.Warn("cannot tail file", "path", req.Path, "err", err)
		http.Error(w, err.Error(), http.StatusUnprocessableEntity)
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

func (s *server) handleRemoveFile(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path string `json:"path"`
	}
	if !decodeJSON(w, r, &req) || !require(w, req.Path, "path") {
		return
	}

	if !s.stopTail(req.Path) {
		http.Error(w, "file is not being tailed", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) handleUploadLog(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Data string `json:"data"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}

	s.broadcast(newMessage(req.Data, ""))
	w.WriteHeader(http.StatusNoContent)
}

func decodeJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		http.Error(w, "invalid JSON body: "+err.Error(), http.StatusBadRequest)
		return false
	}
	return true
}

func require(w http.ResponseWriter, value, name string) bool {
	if value == "" {
		http.Error(w, "missing "+name, http.StatusBadRequest)
		return false
	}
	return true
}

func mapKeys[K comparable, V any](m map[K]V) []K {
	keys := make([]K, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	return keys
}

func mapKeysSorted[V any](m map[string]V) []string {
	keys := mapKeys(m)
	slices.Sort(keys)
	return keys
}
