# Bun

The default. `bun .output/server/index.mjs` starts the server itself and listens on `PORT` (default 3000) and `HOST`; importing the entry starts nothing. A port that is in use stops the start with `Port 3000 is in use; pick another with PORT`; the server never shares a port with another process. Started with `node`, the entry prints one line and exits with code 1: build with `--preset node` to run on Node. It runs [WebSockets](/server#websockets), as `node` does. It is the only preset that runs the `sqlite` storage driver, and the only one that runs the `bun-sql` and `bun-sqlite` connections of [`@hamur/db`](/database#connections). The `redis` storage driver also runs on `node` and `cloudflare`, and `s3` on every preset.

## Reference

|                      |                   |
| -------------------- | ----------------- |
| Preset               | `bun`             |
| Runs on              | Bun               |
| `event.runtime.name` | `bun`             |
| Server target        | `bun`             |
| Lifetime, startup    | `process`, `load` |

### Output

```text
.output/
  hamur.json
  public/                    client assets and public/ files, with .gz, .br and .zst copies when build.compressPublic is on
  server/
    index.mjs                the server entry
    public-assets.json       size and strong ETag of every public file
    node_modules/            traced externals, with package.json (only when the build traced any)
```

### Config keys

| Key                         | Default               | What it does                                                                                                     |
| --------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `server.https`              | unset                 | `{ key, cert, ca?, passphrase? }` makes the server serve TLS; env `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` win       |
| `server.unix`               | unset                 | listen on this Unix socket instead of `PORT` and `HOST`; env `HAMUR_UNIX_SOCKET` wins                            |
| `server.http2`              | `false`               | also serve HTTP/2 on the same port; env `HAMUR_HTTP2` wins; experimental in Bun                                  |
| `server.http3`              | `false`               | also listen for HTTP/3 over UDP on the same port number; needs TLS; env `HAMUR_HTTP3` wins; experimental in Bun  |
| `server.maxRequestBodySize` | `134217728` (128 MiB) | the largest request body the server accepts                                                                      |
| `server.staticRoutesMax`    | 50 MiB                | bytes of the shared `/_hamur/` files, the ones every page loads, registered as `Bun.serve` `routes` (`bun` only) |
| `build.compressPublic`      | `false`               | write `.br`, `.zst` and `.gz` copies of text, JSON, SVG, font and WASM files of 1 KiB or more                    |

### Detection

None. Name it with `--preset`, `preset` in the config or `HAMUR_PRESET`; no environment variable selects it.

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Run `bun .output/server/index.mjs` on the host, or build an image with [`hamur build --docker`](/deploy/platforms/docker). The preview command of the preset, which `hamur preview` runs or prints, is `bun .output/server/index.mjs`.

### Limits

- Runs: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, private `app/env.ts` entries read at run time.
- Does not run: Durable Object classes.
- `scheduledTasks` run in process in UTC, `tasks.runOnStart` runs, and `tasks.queue` does not apply (`enqueue` runs the task in process, not durably). The request body limit is `server.maxRequestBodySize`, 128 MiB.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

@include samples/deploy-bun.sh

`hamur preview` runs the same command.

## HTTPS and Unix sockets

The `bun` and `node` servers can terminate TLS themselves. Set `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` at start, or `server.https: { key, cert, ca?, passphrase? }` in the config; the variables win. Each value is PEM text, or a file path when it does not start with `-----BEGIN`. A key without a cert fails the start (`server.https needs both a key and a cert (cert is missing; set HAMUR_SSL_CERT or server.https.cert)`), and a path that cannot be read fails it too: `server.https.cert: cannot read /etc/x.pem: <message>`. `bun` passes the pair to `Bun.serve` as `tls` and `node` uses `node:https`; WebSocket routes work over `wss://` on both.

`HAMUR_UNIX_SOCKET=/run/app.sock`, or `server.unix`, listens on that Unix socket instead of `PORT` and `HOST`. A socket file left by a process that died is removed at start, but only after a connection to it is refused; a file that is not a socket is never touched. A socket another server is listening on is kept, and the new server stops with `unix socket /run/app.sock is in use`. With `node.cluster`, the primary checks the file once and the workers share the socket.

## HTTP/2 and HTTP/3

Bun marks `http2` and `http3` of `Bun.serve` experimental, so both are off until you turn them on: `server.http2: true` and `server.http3: true` in the config, or `HAMUR_HTTP2=1` and `HAMUR_HTTP3=1` at start (the variables win; `1` and `true` are on, `0` and `false` are off, an empty variable is unset, and any other value stops the start with `HAMUR_HTTP3 must be 1, true, 0 or false (got "yes")`). Bun's 1.4 release notes say "Don't ship `http3: true` to production yet" (https://bun.com/1.4), and HTTP/3 fixes after Bun 1.4.5 come with its next release. A Bun bug in either is Bun's to fix; Hamur carries no workaround.

- **HTTP/2** is served on the same port. Over TLS a client that offers `h2` gets HTTP/2 and every other client gets HTTP/1.1. Without TLS a connection that opens with the HTTP/2 preface gets HTTP/2 (h2c, for `curl --http2-prior-knowledge` or a proxy's h2c upstream); a browser never does.
- **HTTP/3** listens for QUIC on the same port number over UDP, so open that UDP port in the firewall and map the same number on TCP and UDP (`-p 443:443 -p 443:443/udp`). Bun's `Alt-Svc` names the port the server listens on (`PORT`), so `PORT` must be the public port: `-e PORT=443 -p 443:443 -p 443:443/udp`, and in Kubernetes a Service whose `port` equals its `targetPort`, with a TCP and a UDP entry. Behind a mapping that changes the number (`-p 443:3000`), browsers try a port nothing answers and stay on TCP. It needs TLS: without it the start stops with `HAMUR_E2084`, and with a Unix socket (`HAMUR_UNIX_SOCKET`, `server.unix`) it stops with `HAMUR_E2085`; a UDP port that another process holds stops it with `UDP port 3000 is in use, and HTTP/3 needs it; free it, pick another with PORT, or turn HTTP/3 off`; the build warns (`HAMUR_W2083`) when it finds no TLS, since the server's environment can supply the pair.
- **WebSocket** routes keep working with both on: Bun has no WebSocket over HTTP/2 or HTTP/3, so browsers open `wss://` over HTTP/1.1 on the same port.
- **`Alt-Svc`.** Browsers reach HTTP/3 by loading a page over HTTP/1.1 or HTTP/2 first and reading `Alt-Svc`. Bun sends `Alt-Svc: h3=":<port>"; ma=86400` itself when `http3` is on; Hamur adds no header. Bun adds its header to every answer, `routes` included; an `alt-svc` that a route rule or `server.securityHeaders` sets is sent as well and does not replace it, so the response then carries two.

Try it with `curl --http3 -k -I https://localhost:3000/` (a curl built with HTTP/3). A browser takes HTTP/3 from `Alt-Svc` only with a publicly trusted certificate; Chrome refuses a self-signed or locally trusted one. To try it in Chrome, start it with `--origin-to-force-quic-on=localhost:3000 --ignore-certificate-errors-spki-list=<base64 sha256 of the public key>`. Behind a proxy (Caddy, Traefik, nginx) or Cloudflare, leave `server.http3` off: the proxy speaks HTTP/3 to browsers and sets its own `Alt-Svc`, and Cloudflare removes the origin's and never uses HTTP/3 to it. `server.http2` helps there only when the proxy speaks h2c or h2 to its upstream (Caddy or Traefik `h2c://`, Cloudflare's HTTP/2 to the origin over TLS). `hamur dev` serves HTTP/1.1; try the options with `hamur preview` and `devServer.https`, and `hamur preview` with `server.http3` and no `devServer.https` stops with `HAMUR_E2084`.

## Hashed assets as routes

At start the `bun` server registers the shared client files as `Bun.serve` `routes` with prebuilt responses, so Bun answers them from memory before the handler runs: the client entry, then the JavaScript and CSS of the app modules, the browser plugins and `app/app`, then the global CSS, the files every page loads. Every other hashed file below `/_hamur/`, such as a page's own chunk, is served by the handler, so the number of routes does not grow with the app. The answer is the same through either path: the same status, headers (the strong `ETag`, the immutable `Cache-Control`, the security headers) and body, a `304` on a matching `If-None-Match`, and `HEAD`, and, with [`server.compress`](/deploy/presets/node#compression), the compressed form of a file of `threshold` bytes or more. `server.staticRoutesMax` is the most bytes registered in total (default `52428800`, 50 MiB; `0` registers none); a shared file that would pass it stays on the handler. Files with precompressed variants, files a route rule can match (so a `headers` rule on `/_hamur/**` still applies), and every method but `GET` and `HEAD` stay on the handler too. A route is answered before hooks, server middleware, the request log and `Range` are looked at, so the build leaves the routes out when `server.csp`, `server.requestLog`, `server.tracing`, `server.metrics` or `server.serverTiming` is on. The [Bun executable](/deploy/presets/bun-compile) serves these files through the handler.

## Errors outside the handler

A throw that gets past the app handler, for example while a response streams, reaches `Bun.serve`'s `error` option. The `bun` server sets it: the error is written to the server log through the same logger as every other error (with the method and path when the request is known), and the visitor gets Hamur's own `500 Internal Server Error`, never Bun's `Something went wrong!`. A request that prefers HTML gets the built-in error page and any other gets the JSON `{ "status": 500, "message": "Internal Server Error" }`. The message and stack of the throw are in the log only. The [Bun executable](/deploy/presets/bun-compile) and `hamur dev` do the same. The custom `error.*` page of the app is not used here, since the app handler that renders it is the part that failed. A response whose headers were already sent keeps its status, and the connection ends.

## Shutdown

The `bun` and `node` servers drain on the first `SIGTERM` or `SIGINT`: they stop accepting connections and give requests in flight up to 10 seconds, then close the connections that are left, run the `close` [server hook](/server#plugins-and-hooks) (also for up to 10 seconds) and exit with code 0. A second signal exits with code 1 at once.

Other details of these two servers: the `node` server sets `keepAliveTimeout` to 65 seconds, above the idle timeout of common load balancers. Its `requestTimeout`, `headersTimeout` (66 seconds by default) and `maxConnections` come from the `node` config key; a `HEAD` request is answered with the headers only, even on a streaming route, and a client that leaves mid-upload is not logged as an error. The `bun` server sets no idle timeout on a `text/event-stream` response. Files in `public/` answer a `Range` request with 206 and `Accept-Ranges: bytes`.
