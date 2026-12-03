# Multi-stage Dockerfile untuk Backend Golang EduVance LMS
FROM golang:1.22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache git

COPY go.mod ./
COPY go.sum* ./
RUN go mod download || true

COPY . .

# Pastikan go.sum sinkron dan build binary statis Linux 64-bit
RUN go mod tidy && CGO_ENABLED=0 GOOS=linux go build -o server main.go

# Production stage minimal
FROM alpine:3.19

WORKDIR /app

RUN apk --no-cache add ca-certificates tzdata
ENV TZ=Asia/Jakarta

COPY --from=builder /app/server .
COPY init.sql ./

EXPOSE 8080

CMD ["./server"]
