FROM node:22-slim AS web
WORKDIR /app
COPY web/package.json web/package-lock.json ./web/
RUN npm --prefix web ci
COPY web ./web
RUN npm --prefix web run build

FROM rust:1.98-bookworm AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock build.rs ./
COPY src ./src
COPY --from=web /app/web/dist ./web/dist
ARG CARGO_BUILD_JOBS=2
RUN cargo build --release --locked --jobs "$CARGO_BUILD_JOBS"

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
 && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /data && chown 568:568 /data && chmod 700 /data

COPY --from=builder /app/target/release/scena /usr/local/bin/scena

USER 568:568

ENV SCENA_LISTEN=0.0.0.0:8787
ENV SCENA_DATA_DIR=/data

EXPOSE 8787

ENTRYPOINT ["scena", "serve"]
