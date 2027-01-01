.PHONY: test lint check

test:
	cd backend && go test ./...

lint:
	cd backend && golangci-lint run

check: lint test
	cd backend && go build ./...
