# Both build stages run on the builder's own processor, which is fast. Only the Go binary differs per processor.
FROM --platform=$BUILDPLATFORM node:24-alpine AS frontend
WORKDIR /src
# Copied first, so a code change does not install every package again.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS backend
WORKDIR /src
COPY backend/ ./
ARG TARGETARCH
# The final image has no C library, so the binary must not need one.
RUN CGO_ENABLED=0 GOARCH=$TARGETARCH go build -o /server ./cmd/server

FROM scratch
COPY --from=backend /server /server
COPY --from=frontend /src/dist /static
ENV STATIC_DIR=/static
# A number, because this image has no user names.
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/server"]
