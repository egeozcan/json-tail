package main

import (
	"log/slog"
	"time"

	gonanoid "github.com/matoous/go-nanoid/v2"
)

// message is a single log line, as sent to the browser.
type message struct {
	ID       string    `json:"id"`
	Text     string    `json:"data"`
	FilePath string    `json:"path,omitempty"`
	Date     time.Time `json:"date"`
}

func newMessage(text, filePath string) *message {
	id, err := gonanoid.New()
	if err != nil {
		slog.Error("generating message id", "err", err)
	}

	return &message{ID: id, Text: text, FilePath: filePath, Date: time.Now()}
}
