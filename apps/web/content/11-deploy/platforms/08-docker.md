# Docker

`hamur build --docker` builds as usual and then writes a `Dockerfile` and a `.dockerignore` at the app root. It works with the `bun` and `node` presets, and with the host aliases of `node`; any other preset stops before the build with `--docker needs the bun or node preset`.

A file that exists is never overwritten: the build prints `Dockerfile exists; left as is` (or `.dockerignore exists; left as is`) and goes on, so you can edit the generated files and keep them.

The `Dockerfile` has two stages. The build stage starts from `oven/bun:1.4`, installs with `bun install --frozen-lockfile` (copy your `bun.lock` next to `package.json`) and runs `bun run hamur build --preset bun` or `--preset node`. The run stage starts from `oven/bun:1.4-slim` for `bun` and `node:24-slim` for `node`, copies only `.output/`, sets `PORT=3000`, exposes it (and the same number over UDP for the `bun` runtime when `server.http3` is `true` or `HAMUR_HTTP3` is set when you build; with `HAMUR_HTTP3` set only at run time, add `EXPOSE 3000/udp` yourself; either way publish `-p <port>:<port>/udp`) and starts `.output/server/index.mjs` with the matching runtime. Packages the build traced into `.output/server/node_modules` (see [Traced externals](/deploy/platforms/traced-externals)) travel with `.output/`, so the run stage installs nothing.

The image checks itself with a `HEALTHCHECK` that requests `/` through `bun -e` or `node -e` and `fetch`, and fails on a status of 400 or more; the slim images have no `curl`. The scheme follows how the server gets its TLS: when the config sets `server.https` the generated check requests `https://`; otherwise the container's environment picks it, and with both `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` set the check requests `https://` too. It does not verify the certificate, so a container that serves TLS (or HTTP/3, which needs it) is healthy without a change to the `HEALTHCHECK`. `.dockerignore` lists `node_modules`, `.output`, `.hamur`, `.git` and `.env*`, so a secret in a local `.env` never reaches the image: pass it with `docker run -e` or your platform's settings.

@include samples/deploy-docker.sh
