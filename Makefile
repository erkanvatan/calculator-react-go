.PHONY: dev dev-backend dev-frontend test lint check docker demo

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
