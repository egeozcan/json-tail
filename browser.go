package main

import (
	"os/exec"
	"runtime"
)

// openURL opens a URL for the user; tests replace it.
var openURL = openBrowser

// openBrowser opens url in the user's default browser.
func openBrowser(url string) error {
	args := browserCommand(runtime.GOOS, url)
	return exec.Command(args[0], args[1:]...).Start()
}

// browserCommand returns the command that opens url on the given OS.
func browserCommand(goos, url string) []string {
	switch goos {
	case "darwin":
		return []string{"open", url}
	case "windows":
		return []string{"rundll32", "url.dll,FileProtocolHandler", url}
	default:
		return []string{"xdg-open", url}
	}
}
