.PHONY: dev dev-backend dev-frontend test lint check coverage docker demo

# -j2 runs both at once, and Ctrl+C stops both.
dev: frontend/node_modules
	$(MAKE) -j2 dev-backend dev-frontend

dev-backend:
	cd backend && go run ./cmd/server

dev-frontend:
	cd frontend && npm run dev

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

# The reports are made first, so a failing test leaves the old page alone.
coverage: frontend/node_modules
	mkdir -p docs/dist
	cd backend && go test -coverpkg=./... -coverprofile=../docs/dist/backend.out ./...
	cd backend && go tool cover -func=../docs/dist/backend.out > ../docs/dist/backend.txt
	cd frontend && npm test -- --coverage
	{ \
		printf '# Test coverage\n\nHow much of the code the tests run. Made by `make coverage`, so do not edit it by hand.\n'; \
		printf '\n## Backend\n\n```text\n'; \
		awk '{ sub("^github.com/erkanvatan/calculator-react-go/", ""); printf "%-29s %-20s %6s\n", $$1, $$2, $$3 }' \
			docs/dist/backend.txt; \
		printf '```\n\n## Frontend\n\n```text\n'; \
		cat docs/dist/frontend/coverage.txt; \
		printf '```\n'; \
	} > docs/coverage.md

docker:
	docker build -t calculator-react-go .

demo: frontend/node_modules docs/demo/node_modules
	cd docs/demo && npx playwright install --only-shell chromium
	cd frontend && npm run build
	cd backend && go build -o ../docs/demo/dist/server ./cmd/server
	node docs/demo/record.ts
	ffmpeg -v error -y -i docs/demo/dist/demo.webm -vf fps=12 \
		-c:v libwebp_anim -q:v 90 -loop 0 docs/demo.webp

# npm does not always update the folder's own timestamp, so touch it.
frontend/node_modules: frontend/package.json frontend/package-lock.json
	cd frontend && npm ci
	touch $@

docs/demo/node_modules: docs/demo/package.json docs/demo/package-lock.json
	cd docs/demo && npm ci
	touch $@
