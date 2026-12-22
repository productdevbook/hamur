import { readdir } from "node:fs/promises"
import { join, sep } from "node:path"
import type { ServedOutput } from "./app.ts"
import { stopProcess, track } from "./processes.ts"
import { startOnFreePort } from "./ports.ts"

/** The `workerd` binary on `PATH`, if any. With `HAMUR_TEST_WORKERD=1` a missing one is an error, so no test is skipped for it. */
export function findWorkerd(): string | null {
  const binary = Bun.which("workerd")
  if (!binary && process.env.HAMUR_TEST_WORKERD === "1")
    throw new Error("workerd is not on PATH, and HAMUR_TEST_WORKERD=1 requires it")
  return binary
}

interface WranglerOutput {
  compatibility_date: string
  compatibility_flags?: string[]
  durable_objects?: { bindings?: Array<{ name: string; class_name: string; script_name?: string }> }
  kv_namespaces?: Array<{ binding: string }>
  send_email?: Array<{ name: string }>
  assets?: { run_worker_first?: string[] | boolean }
}

/** What Cloudflare does before a Worker with assets: the patterns of `assets.run_worker_first` (`*` matches any characters, `/` included; a `!` prefix excludes) send a request to the Worker, any other goes to the assets, and a miss, or a method other than GET and HEAD, falls to the Worker. */
export const ASSETS_FRONT = String.raw`const matches = (glob, path) => new RegExp("^" + glob.split("*").map((part) => part.replace(/[.+?^$/{}()|[\]\\]/g, "\\$&")).join(".*") + "$").test(path);
export default {
  async fetch(request, env) {
    const first = env.FIRST;
    const path = new URL(request.url).pathname;
    const patterns = Array.isArray(first) ? first : [];
    const toWorker = first === true || (patterns.some((glob) => !glob.startsWith("!") && matches(glob, path)) && !patterns.some((glob) => glob.startsWith("!") && matches(glob.slice(1), path)));
    if (request.method !== "GET" && request.method !== "HEAD") {
      // A body the Worker leaves unread behind a service binding makes workerd close the client's connection.
      const body = await request.arrayBuffer();
      return env.WORKER.fetch(new Request(request, { body }));
    }
    if (toWorker) return env.WORKER.fetch(request);
    const asset = await env.ASSETS.fetch(request);
    return asset.status === 404 ? env.WORKER.fetch(request) : asset;
  },
};
`

/** What Cloudflare's assets do with a page's path before the disk: a path whose last segment has no dot is answered by its `index.html` as `text/html` when there is one, as the derived `html_handling` serves a prerendered page. */
export const ASSETS_HTML = String.raw`export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The disk service answers a folder with a JSON list, and a file as application/octet-stream.
    const fromDisk = async () => {
      const file = await env.DISK.fetch(request);
      return file.headers.get("content-type") === "application/json" ? new Response(null, { status: 404 }) : file;
    };
    if (!/\/[^/.]*$/.test(url.pathname)) return fromDisk();
    url.pathname = url.pathname.replace(/\/?$/, "/index.html");
    const page = await env.DISK.fetch(new Request(url, request));
    if (page.status !== 404) {
      const html = new Response(page.body, page);
      html.headers.set("content-type", "text/html; charset=utf-8");
      return html;
    }
    await page.body?.cancel();
    return fromDisk();
  },
};
`

/** A KV stand-in for workerd, which has no KV of its own: an in-memory map with `get`, `put` and `delete`, reached through a service binding's RPC. */
export const KV_STAND_IN = `import { WorkerEntrypoint } from "cloudflare:workers";
const values = new Map();
export default class extends WorkerEntrypoint {
  get(key) { return values.get(key) ?? null; }
  put(key, value) { values.set(key, value); }
  delete(key) { values.delete(key); }
}
`

/** The class `cloudflare:email` exports, which workerd takes from an internal module its host adds. */
export const EMAIL_MESSAGE = `class EmailMessage {
  constructor(from, to, raw) { Object.assign(this, { from, to, raw }); }
}
export default { EmailMessage };
`

/** A `send_email` stand-in for workerd, which has no mail service: a wrapped binding that keeps what `send` got and hands it back from `sent()`. */
export const SEND_EMAIL_STAND_IN = `const sent = [];
export default function () {
  return {
    async send(message) { sent.push({ from: message.from, to: message.to, raw: message.raw }); },
    sent() { return sent; },
  };
}
`

const servesAssets = (wrangler: WranglerOutput): boolean => wrangler.assets !== undefined

/** A `workerd serve` config for a cloudflare build in `root`: the worker from `.output/server/index.mjs` (its other `.mjs` and `.wasm` files as modules) with the date and flags of `.output/wrangler.json`, an `ASSETS` service that serves a page's `index.html` over a disk service on `public/`, its Durable Object bindings in memory, one HTTP socket. */
export function workerdConfig(
  wrangler: WranglerOutput,
  port: number,
  modules: string[] = ["index.mjs"],
  env: Record<string, string> = {},
  trusted?: string,
): string {
  const key = process.env.HAMUR_KEY ? `, (name = "HAMUR_KEY", text = ${JSON.stringify(process.env.HAMUR_KEY)})` : ""
  const vars = Object.entries(env)
    .map(([name, value]) => `, (name = ${JSON.stringify(name)}, text = ${JSON.stringify(value)})`)
    .join("")
  const flags = (wrangler.compatibility_flags ?? []).map((flag) => JSON.stringify(flag)).join(", ")
  const durable = (wrangler.durable_objects?.bindings ?? []).filter((binding) => binding.script_name === undefined)
  const classes = [...new Set(durable.map((binding) => binding.class_name))]
  const objects = classes.length
    ? `
      durableObjectNamespaces = [${classes.map((name) => `(className = ${JSON.stringify(name)}, uniqueKey = ${JSON.stringify(`hamur-${name}`)})`).join(", ")}],
      durableObjectStorage = (inMemory = void),`
    : ""
  const front = servesAssets(wrangler)
  const first = front ? JSON.stringify(wrangler.assets!.run_worker_first ?? false) : ""
  const kv = (wrangler.kv_namespaces ?? [])
    .map((namespace) => `, (name = ${JSON.stringify(namespace.binding)}, service = "kv")`)
    .join("")
  const email = (wrangler.send_email ?? [])
    .map((binding) => `, (name = ${JSON.stringify(binding.name)}, wrapped = (moduleName = "hamur-test:email"))`)
    .join("")
  const extensions = email
    ? `
  extensions = [(modules = [
    (name = "hamur-test:email", internal = true, esModule = embed "email.mjs"),
    (name = "cloudflare-internal:email", internal = true, esModule = embed "email-message.mjs"),
  ])],`
    : ""
  const bound =
    kv +
    email +
    durable
      .map(
        (binding) =>
          `, (name = ${JSON.stringify(binding.name)}, durableObjectNamespace = (className = ${JSON.stringify(binding.class_name)}))`,
      )
      .join("")
  return `using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    (name = "main", worker = (
      modules = [${modules.map((name) => `(name = ${JSON.stringify(name)}, ${name.endsWith(".wasm") ? "wasm" : "esModule"} = embed ${JSON.stringify(`.output/server/${name}`)})`).join(", ")}],
      compatibilityDate = ${JSON.stringify(wrangler.compatibility_date)},
      compatibilityFlags = [${flags}],${objects}
      bindings = [(name = "ASSETS", service = "assets")${key}${vars}${bound}],
    )),
    (name = "assets", worker = (
      modules = [(name = "assets.mjs", esModule = embed "assets.mjs")],
      compatibilityDate = ${JSON.stringify(wrangler.compatibility_date)},
      bindings = [(name = "DISK", service = "disk")],
    )),
    (name = "disk", disk = (path = ".output/public", writable = false)),${
      trusted
        ? `
    (name = "internet", network = (
      allow = ["public", "private", "local"],
      tlsOptions = (trustedCertificates = [${JSON.stringify(trusted)}]),
    )),`
        : ""
    }${
      kv
        ? `
    (name = "kv", worker = (
      modules = [(name = "kv.mjs", esModule = embed "kv.mjs")],
      compatibilityDate = ${JSON.stringify(wrangler.compatibility_date)},
    )),`
        : ""
    }${
      front
        ? `
    (name = "front", worker = (
      modules = [(name = "front.mjs", esModule = embed "front.mjs")],
      compatibilityDate = ${JSON.stringify(wrangler.compatibility_date)},
      compatibilityFlags = [${flags}],
      bindings = [(name = "WORKER", service = "main"), (name = "ASSETS", service = "assets"), (name = "FIRST", json = ${JSON.stringify(first)})],
    )),`
        : ""
    }
  ],
  sockets = [(name = "http", address = "127.0.0.1:${port}", http = (), service = "${front ? "front" : "main"}")],${extensions}
);
`
}

/**
 * Runs the cloudflare build in `root` with `workerd serve` on a free port and waits until it answers; the run's end kills it if the test
 * did not stop it. With `trusted`, a certificate in PEM, the worker also reaches this machine and takes that certificate over TLS.
 */
export function serveWorkerd(root: string, env: Record<string, string> = {}, trusted?: string): Promise<ServedOutput> {
  return startOnFreePort((port) => serveWorkerdOn(port, root, env, trusted))
}

async function serveWorkerdOn(
  port: number,
  root: string,
  env: Record<string, string>,
  trusted?: string,
): Promise<ServedOutput> {
  const binary = findWorkerd()
  if (!binary) throw new Error("workerd not found on PATH")
  const wrangler = await Bun.file(join(root, ".output/wrangler.json")).json()
  const config = join(root, "workerd.capnp")
  const files = ((await readdir(join(root, ".output/server"), { recursive: true })) as string[])
    .filter((file) => file.endsWith(".mjs") || file.endsWith(".wasm"))
    .map((file) => file.split(sep).join("/"))
  // workerd runs the first module as the worker, and readdir has no order.
  files.sort((a, b) => Number(b === "index.mjs") - Number(a === "index.mjs"))
  await Bun.write(config, workerdConfig(wrangler, port, files, env, trusted))
  await Bun.write(join(root, "assets.mjs"), ASSETS_HTML)
  if (servesAssets(wrangler)) await Bun.write(join(root, "front.mjs"), ASSETS_FRONT)
  if (wrangler.kv_namespaces?.length) await Bun.write(join(root, "kv.mjs"), KV_STAND_IN)
  if (wrangler.send_email?.length) {
    await Bun.write(join(root, "email.mjs"), SEND_EMAIL_STAND_IN)
    await Bun.write(join(root, "email-message.mjs"), EMAIL_MESSAGE)
  }
  const child = track(Bun.spawn([binary, "serve", config], { cwd: root, stdout: "pipe", stderr: "pipe" }))
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  }
  const origin = `http://127.0.0.1:${port}`
  const stop = () => stopProcess(child, 2000)
  const deadline = performance.now() + 30_000
  while (performance.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`workerd serve exited with ${child.exitCode}:\n${text}`)
    const up = await fetch(origin, { method: "HEAD" }).then(
      () => true,
      () => false,
    )
    if (up) return { origin, output: () => text, kill: (signal) => child.kill(signal), exited: child.exited, stop }
    await Bun.sleep(25)
  }
  await stop()
  throw new Error(`workerd serve did not answer on ${origin}:\n${text}`)
}
