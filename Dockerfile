# Keystone server + web app, self-hosted in one container.
#   docker build -t keystone .
#   docker run -p 3000:3000 -v keystone-data:/data -e OMNIROUTE_API_KEY=... keystone

FROM rust:1-bookworm AS rust-build
WORKDIR /src
RUN rustup target add wasm32-unknown-unknown \
    && cargo install wasm-bindgen-cli --version 0.2.130 --locked
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build -p keystone-wasm --target wasm32-unknown-unknown --release \
    && wasm-bindgen target/wasm32-unknown-unknown/release/keystone_wasm.wasm --out-dir web/src/wasm --target web --out-name keystone_wasm \
    && cargo build -p keystone-server --release

FROM node:22-bookworm-slim AS web-build
WORKDIR /src
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
COPY --from=rust-build /src/web/src/wasm ./src/wasm
RUN npm run build

FROM debian:bookworm-slim AS runtime
RUN useradd --system --uid 10001 --create-home keystone \
    && mkdir -p /data && chown keystone:keystone /data
COPY --from=rust-build /src/target/release/keystone-server /usr/local/bin/keystone
COPY --from=web-build /src/web/dist /app/web/dist
USER keystone
ENV KEYSTONE_HOST=0.0.0.0 \
    KEYSTONE_PORT=3000 \
    KEYSTONE_DATA_DIR=/data \
    KEYSTONE_WEB_DIR=/app/web/dist
EXPOSE 3000
VOLUME ["/data"]
CMD ["keystone", "serve"]
