.PHONY: test lint check

test: frontend/node_modules
	cd backend && go test ./...
	cd frontend && npm test

lint: frontend/node_modules
	cd backend && golangci-lint run
	cd frontend && npm run lint
	cd frontend && npm run typecheck

check: lint test
	cd backend && go build ./...
	cd frontend && npm run build

# npm does not always update the folder's own timestamp, so touch it.
frontend/node_modules: frontend/package.json frontend/package-lock.json
	cd frontend && npm ci
	touch $@
