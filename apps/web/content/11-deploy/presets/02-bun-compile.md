# Bun executable

`--preset bun-compile` builds the app as one executable at `.output/app`: the Bun runtime, the server and every public file in a single file you copy to a host that has nothing installed. It has no detection; name it with `--preset` or `preset`.

## Reference

|                      |                             |
| -------------------- | --------------------------- |
| Preset               | `bun-compile`               |
| Runs on              | any host that runs a binary |
| `event.runtime.name` | `bun`                       |
| Server target        | `bun`                       |
| Lifetime, startup    | `process`, `load`           |

### Output

```text
.output/
  hamur.json
  <name>                     the executable: the Bun runtime, the server and every public file (<name>.exe for Windows)
  public/                    still written, so a CDN can serve it
```

### Config keys

| Key                 | Default           | What it does                                                                                                                 |
| ------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `bunCompile.name`   | `"app"`           | the file name below `.output/`                                                                                               |
| `bunCompile.target` | the build machine | any `Bun.Build.CompileTarget`, such as `bun-linux-x64`                                                                       |
| `build.bytecode`    | `true`            | Bun bytecode of the server in the executable; `false` omits it, `"aot"` holds [machine code](#ahead-of-time-compile) instead |
| `server.https`      | unset             | as on `bun`; env `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` win                                                                    |
| `server.unix`       | unset             | as on `bun`; env `HAMUR_UNIX_SOCKET` wins                                                                                    |
| `server.http2`      | `false`           | as on `bun`; env `HAMUR_HTTP2` wins; experimental in Bun                                                                     |
| `server.http3`      | `false`           | as on `bun`; needs TLS; env `HAMUR_HTTP3` wins                                                                               |

### Detection

None. Name it with `--preset`, `preset` in the config or `HAMUR_PRESET`; no environment variable selects it.

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Copy `.output/<name>` to the host and run it. `hamur preview` runs it. The preview command of the preset, which `hamur preview` runs or prints, is `.output/app`.

### Limits

- Runs: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, private `app/env.ts` entries read at run time.
- Does not run: Durable Object classes.
- `build.external` and `build.serverBundles` fail the build; the default `data` and `session` mounts are in memory; `bun-compile` reads no `.env`, `bunfig.toml` or `tsconfig.json` at run time.
- `scheduledTasks` run in process in UTC, `tasks.runOnStart` runs, and `tasks.queue` does not apply (`enqueue` runs the task in process, not durably). The request body limit is `server.maxRequestBodySize`, 128 MiB.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```ts
export default defineConfig(() => ({ preset: "bun-compile", bunCompile: { target: "bun-linux-x64", name: "site" } }))
```

`bunCompile.target` is any `Bun.Build.CompileTarget` (`bun-linux-x64`, `bun-linux-arm64-musl`, `bun-darwin-arm64`, `bun-windows-x64`, and the `-baseline` and `-modern` forms); unset it is the machine that builds, and another target makes Bun download that platform's runtime. `bunCompile.name` is the file name below `.output/` (default `app`, and `.exe` is added for a `bun-windows-*` target, or on Windows when no target is set). A target that is not one of Bun's fails the load: `bunCompile.target "bun-linux" is not a Bun compile target`.

`build.bytecode` is `true` on this preset unless the app sets it to `false`: the executable carries Bun bytecode of the server, so it starts sooner and is larger. On a hello app built with Bun 1.4.5, the start to the first response was a median of 28.8 ms with bytecode and 82.6 ms without, and the executable grew from 110,459,056 to 115,304,624 bytes (+4.4%); the figures are information only. Set `build.bytecode: false` to build the executable without bytecode. If Bun fails the build with bytecode on, `hamur build` fails with Bun's message and `; set build.bytecode to false to build the executable without bytecode`; it does not retry. With `"aot"` the executable holds [machine code](#ahead-of-time-compile) in place of JavaScript and bytecode; another value fails the load: `build.bytecode must be true, false or "aot" (got "yes")`. Any other preset leaves bytecode off, and `build.bytecode: true` there fails with `build.bytecode needs the bun-compile preset: Bun writes ESM bytecode only into a compiled executable`.

The executable starts the server whenever it runs: it listens on `PORT` (default 3000) and `HOST`, drains on `SIGTERM` and `SIGINT`, and reads `HAMUR_SSL_KEY`, `HAMUR_SSL_CERT` and `HAMUR_UNIX_SOCKET` (or `server.https` and `server.unix`) as the [bun server](/deploy/presets/bun#https-and-unix-sockets) does. It reads `server.http2`, `server.http3`, `HAMUR_HTTP2` and `HAMUR_HTTP3` too ([HTTP/2 and HTTP/3](/deploy/presets/bun#http2-and-http3)). `hamur preview` runs it.

- **Nothing is read from the directory it runs in.** It loads no `.env`, `bunfig.toml` or `tsconfig.json`; its environment is the host's.
- **Public files are inside it.** `.output/public/` (the `.gz`, `.br` and `.zst` copies and the prerendered pages too) is embedded and answered with the same strong ETags, ranges and `Accept-Encoding` choice as on `bun`. `.output/public/` is still written, so you can serve it from a CDN.
- **No `build.external`.** A package that is not bundled is not in the file: `build.external "pg-native" cannot run in a bun-compile executable: it is not embedded`. `build.serverBundles` fails too, because the executable is one file.
- **No default `fs` storage.** The default `data` and `session` mounts are in memory, since the file's own folder is read-only; configure a `storage` mount with a path on the host.
- **Server assets are inlined** whatever their size, and an `isr` route starts from its first render, not from a build-time seed.

## Ahead-of-time compile

```ts
export default defineConfig(() => ({ preset: "bun-compile", build: { bytecode: "aot" } }))
```

`build.bytecode: "aot"` compiles the server to machine code with [Bun's ahead-of-time compiler](https://bun.com/docs/compiler/aot). The executable holds no JavaScript to start from and runs without a JIT. Bun calls the compiler experimental, so it is opt-in.

| On a small app, Bun 1.5.0, Linux x64 | `"aot"`  | bytecode, the default |
| ------------------------------------ | -------- | --------------------- |
| Executable                           | 85.1 MB  | 167.5 MB              |
| Start to first response              | 26 ms    | 48 ms                 |
| Memory after it (RSS)                | 36.4 MiB | 39.3 MiB              |

Each start and memory figure is a median of 5 runs; the figures are information only. The build takes longer, and Bun caches nothing between builds. Once warm, the compiled code is slower than with a JIT: Bun measured 11% for a bundled Express server and 20% for Fastify. Put both under your own load before you choose.

- **Only for the platform of the build.** A `bunCompile.target` of another system, processor or libc (`-musl` on a glibc machine) fails before anything is built: `build.bytecode "aot" cannot build bunCompile.target "bun-linux-arm64" on linux-x64: Bun compiles ahead of time only for the platform the build runs on; build on that platform, or set build.bytecode to true`.
- **`eval` and `new Function` are slow.** They work, and Bun interprets the code they make. A validator that generates code does this too; for zod 4, call `z.config({ jitless: true })`.
- **Built-in objects are read-only.** A package that replaces a method of one, such as `Array.prototype.push`, stops the build or throws a `TypeError` when the line runs. Adding a method works, except on `Object.prototype` and a few others ([Bun's list](https://bun.com/docs/compiler/compatibility#built-in-objects-are-read-only)).
- **An `import()` of a computed path** finds only the files Bun can tell from the path when it builds. Any other one throws `ERR_MODULE_NOT_FOUND`.
- **A function's source can be printed differently.** `fn.toString()` may have other spaces than with bytecode, also in a script written from a function. A cached function without `integrity` takes its cache key from its source, so the two kinds of executable do not share its entries.

If Bun cannot compile the server, `hamur build` fails with Bun's message and `; set build.bytecode to true to build the executable with bytecode instead`; it does not retry. If Bun compiles it but warns about a line that may fail when it runs, the build prints the lines once, as [HAMUR_W2487](/errors/HAMUR_W2487): request those routes from the executable before you deploy it. On any other preset, `"aot"` fails with `build.bytecode "aot" needs the bun-compile preset: Bun compiles ahead of time only into an executable`.
