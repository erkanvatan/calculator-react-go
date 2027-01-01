// Command server runs the calculator API and, if STATIC_DIR is set, serves the
// built frontend.
package main

import (
	"cmp"
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/erkanvatan/calculator-react-go/internal/api"
)

const shutdownTimeout = 10 * time.Second

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	server := &http.Server{
		Addr:        ":" + cmp.Or(os.Getenv("PORT"), "8080"),
		Handler:     newHandler(os.Getenv("STATIC_DIR")),
		ReadTimeout: 5 * time.Second,
		// Long enough to send the frontend's script over a slow phone connection.
		WriteTimeout: 60 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	serveErr := make(chan error, 1)
	go func() {
		log.Printf("listening on %s", server.Addr)
		serveErr <- server.ListenAndServe()
	}()

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}

	// Go back to default signal handling, so a second Ctrl+C stops at once.
	stop()
	log.Print("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	return server.Shutdown(shutdownCtx)
}

// newHandler serves the API, and the files in staticDir unless it is empty.
func newHandler(staticDir string) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("/api/", api.NewHandler())
	if staticDir != "" {
		files := http.FileServer(http.Dir(staticDir))
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			// Without this, a browser may keep an old index.html after an update,
			// which asks for scripts that no longer exist.
			w.Header().Set("Cache-Control", "no-cache")
			// The file server only compares dates. After a rollback index.html is
			// older than the browser's copy, and would wrongly count as unchanged.
			if r.URL.Path == "/" {
				r.Header.Del("If-Modified-Since")
			}
			files.ServeHTTP(w, r)
		})
	}
	return mux
}
