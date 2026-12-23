import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { existsSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import type { BunPlugin } from "bun"
import { realPath } from "../build/paths.ts"
import { importsPlugin } from "../build/imports.ts"
import { loaderGuard, preprocessorGuard } from "../build/assets.ts"
import { createContext } from "../build/context.ts"
import { queryGuard } from "../build/query.ts"
import { defines, plugins, runBuild } from "../build/shared.ts"
import { createDevAssets } from "../dev/assets.ts"
import { appGlobal } from "../shared/app-id.ts"
import { deferredIds } from "../shared/deferred.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { underBase } from "./app.ts"
import { componentMocks } from "./component-mocks.ts"
import type { MountDocument, MountServer } from "./mount.ts"
import { onInterrupt } from "./processes.ts"
import { runStubRead, stubClientSource, stubComponents, type RouteStub, type StubReadCall } from "./route-stub.ts"

interface ServerEntry {
  fetch(request: Request): Response | Promise<Response>
  renderPage(request: Request): Promise<{ payload: unknown }>
}

const PAYLOAD_FILE = "/_payload.json"
const BUILD_PREFIX = "hamur-test-mount-"

interface Bundle {
  script: string
  styles: string[]
}

const PREFIX = "/_hamur/test/mount/"
const READ_PATH = `${PREFIX}read`
const MOUNT_CLIENT = join(import.meta.dir, "mount-client.ts")
const RUNTIME_CLIENT = join(import.meta.dir, "../runtime/client.ts")
const ROUTES_IMPORT = `import routes, { notFound } from "#hamur/routes";`
const ORIGIN = "http://localhost"
const q = JSON.stringify
const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
const scriptJSON = (value: unknown) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
const failure = (error: unknown) => (error instanceof Error ? (error.stack ?? error.message) : String(error))

/** Resolves an import of a replaced component file to its replacement; the replacement itself may import the original. */
function replaceComponents(replacements: ReadonlyMap<string, string>, rootDir: string): BunPlugin {
  return {
    name: "hamur-test-mock-component",
    setup(build) {
      build.onResolve({ filter: /./ }, (args) => {
        let file: string
        try {
          file = realPath(Bun.resolveSync(args.path, args.resolveDir || rootDir))
        } catch {
          return undefined
        }
        const replacement = replacements.get(file)
        return replacement !== undefined && realPath(args.importer) !== replacement ? { path: replacement } : undefined
      })
    },
  }
}

export async function startMountServer(rootDir: string): Promise<MountServer> {
  const hamur = await createContext({ rootDir, dev: true, overrides: { preset: "bun", devServer: { hmr: false } } })
  const { options, vfs, adapter } = hamur
  const { baseURL, rootId, rootTag } = options.app
  const assets = createDevAssets(hamur)
  const files = new Map<string, Blob>()
  const bundles = new Map<string, Promise<Bundle>>()
  const documents = new Map<string, string>()
  const documentStubs = new Map<string, string>()
  const stubServers = new Map<string, Promise<ServerEntry>>()
  let clientEntry: Promise<string> | undefined
  let serverEntry: Promise<ServerEntry> | undefined
  let bundleCount = 0
  let documentCount = 0

  const mountEntrySource = async () => {
    const source = await vfs.source("#hamur/client-entry", "client")
    const runtime = `from ${q(RUNTIME_CLIENT)};`
    if (!source.includes(ROUTES_IMPORT)) throw new Error(`hamur/test: the client entry has no ${ROUTES_IMPORT}`)
    if (!source.includes(runtime)) throw new Error(`hamur/test: the client entry imports no ${RUNTIME_CLIENT}`)
    return source
      .replace(ROUTES_IMPORT, () => "const routes = [];\nconst notFound = undefined;")
      .replace(runtime, () => `from ${q(MOUNT_CLIENT)};`)
  }

  const build = async (
    entry: string,
    component: string | RouteStub,
    replacements: ReadonlyMap<string, string>,
  ): Promise<Bundle> => {
    const id = bundleCount++
    const name = `#hamur/test-mount-${id}`
    clientEntry ??= mountEntrySource()
    const stub = typeof component === "string" ? undefined : stubClientSource(component, stubFile)
    const imports = stub ? stub.imports : [`import __hamurTestComponent from ${q(component as string)};`]
    const target = stub ? `routes: ${stub.routes}` : "component: __hamurTestComponent"
    vfs.set(
      name,
      [
        `import * as __hamurTestEntry from ${q(entry)};`,
        ...imports,
        `import { runtimeConfig as __hamurTestPublicConfig } from "#hamur/config";`,
        `import { setMountTarget } from ${q(MOUNT_CLIENT)};`,
        `setMountTarget({ entry: __hamurTestEntry, ${target}, config: { public: __hamurTestPublicConfig } });`,
        await clientEntry,
      ].join("\n"),
    )
    const publicPath = `${PREFIX}${id}/`
    const conditions = options.build.conditions.client ?? []
    const output = await runBuild(
      {
        entrypoints: [name],
        root: options.rootDir,
        target: "browser",
        format: "esm",
        splitting: false,
        naming: { entry: "mount-[hash].[ext]", chunk: "chunk-[hash].[ext]", asset: "[name]-[hash].[ext]" },
        sourcemap: "inline",
        publicPath,
        define: defines(hamur, "client"),
        plugins: [
          ...(replacements.size ? [replaceComponents(replacements, options.rootDir)] : []),
          assets.query,
          assets.wasm,
          assets.plugin,
          ...plugins(hamur, "client", assets.url),
          importsPlugin(hamur.options.rootDir),
          preprocessorGuard(),
          loaderGuard(hamur),
          queryGuard(hamur),
        ],
        ...(conditions.length ? { conditions } : {}),
        ...(adapter.jsx ? { jsx: adapter.jsx } : {}),
      },
      "client",
      hamur,
    )
    let script: string | undefined
    const styles: string[] = []
    for (const artifact of output.outputs) {
      const path = `${publicPath}${basename(artifact.path)}`
      files.set(path, artifact)
      if (path.endsWith(".css")) styles.push(path)
      else if (artifact.kind === "entry-point" && path.endsWith(".js")) script = path
    }
    if (!script) throw new Error(`hamur/test: the mount build of ${component} wrote no script`)
    return { script, styles }
  }

  const bundle = (entry: string, component: string | RouteStub): Promise<Bundle> => {
    const replacements = new Map<string, string>()
    for (const [file, { replacementFile }] of componentMocks())
      if (replacementFile !== undefined) replacements.set(file, replacementFile)
    const key = `${entry}\0${typeof component === "string" ? component : component.id}\0${JSON.stringify([...replacements])}`
    const known = bundles.get(key)
    if (known) return known
    const built = build(entry, component, replacements)
    bundles.set(key, built)
    built.catch(() => void bundles.delete(key))
    return built
  }

  const page = ({ script, styles }: Bundle, mount: MountDocument, id: string) =>
    [
      "<!doctype html>",
      "<html>",
      "<head>",
      `<meta charset="utf-8">`,
      ...styles.map((href) => `<link rel="stylesheet" href="${attribute(href)}">`),
      "</head>",
      "<body>",
      `<${rootTag} id="${attribute(rootId)}"></${rootTag}>`,
      `<script type="application/json" id="${attribute(appGlobal("_test_props", options.appId))}" data-route="${attribute(underBase(baseURL, mount.route))}" data-path="${attribute(new URL(mount.route, ORIGIN).pathname)}" data-mount="${attribute(id)}">${scriptJSON(mount.props)}</script>`,
      `<script type="module" src="${attribute(script)}"></script>`,
      "</body>",
      "</html>",
      "",
    ].join("\n")

  const stubOf = (request: Request): string | undefined => {
    const marker = new URL(request.url).searchParams.get("_b")
    if (marker?.startsWith(BUILD_PREFIX)) return documentStubs.get(marker.slice(BUILD_PREFIX.length))
    try {
      const mount = new URL(request.headers.get("referer") ?? "").searchParams.get("mount")
      return mount === null ? undefined : documentStubs.get(mount)
    } catch {
      return undefined
    }
  }

  const app = async (request: Request): Promise<Response> => {
    const stub = stubOf(request)
    if (stub !== undefined) {
      let entry = stubServers.get(stub)
      if (!entry) {
        entry = import("./loader.ts").then(async ({ useTestLoader }) => {
          const loader = await useTestLoader()
          return loader.load<ServerEntry>(await loader.stubEntry(stub))
        })
        stubServers.set(stub, entry)
      }
      const server = await entry
      const url = new URL(request.url)
      if (!url.pathname.endsWith(PAYLOAD_FILE)) {
        if (request.headers.get("sec-fetch-dest") === "document")
          return new Response("A route stub navigates inside the page; no document answers its routes", { status: 404 })
        return server.fetch(request)
      }
      const { payload } = await server.renderPage(
        new Request(new URL(url.pathname.slice(0, -PAYLOAD_FILE.length) || "/", url.origin)),
      )
      const { route, data, reads, deps, state, status } = (payload ?? {}) as Record<string, unknown>
      const values = {
        data: (data ?? {}) as Record<string, unknown>,
        reads: reads as Record<string, unknown> | undefined,
      }
      return new Response(
        stringify(
          {
            route,
            data: values.data,
            ...(values.reads ? { reads: values.reads } : {}),
            ...(deps ? { deps } : {}),
            state: state ?? {},
            ...(status === undefined ? {} : { status }),
            ...(url.searchParams.has("_b") ? { buildId: url.searchParams.get("_b") } : {}),
          },
          "payload",
          undefined,
          undefined,
          undefined,
          { ids: deferredIds(values.data, values.reads) },
        ),
        { headers: { "content-type": "application/json", "cache-control": "no-store" } },
      )
    }
    serverEntry ??= import("./loader.ts").then(async ({ useTestLoader }) =>
      (await useTestLoader()).load<ServerEntry>("#hamur/server-entry"),
    )
    return (await serverEntry).fetch(request)
  }

  const stubFile = (path: string): string => {
    const file = resolve(rootDir, path)
    if (!existsSync(file))
      throw new DiagnosticError(
        "HAMUR_E1341",
        diagnostic("HAMUR_E1341", { subject: "hamur/test: mountSuspended", path: q(path), directory: rootDir }),
      )
    return file
  }

  const answer = async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const mount = url.pathname === "/" ? url.searchParams.get("mount") : null
    if (mount !== null) {
      const html = documents.get(mount)
      if (html === undefined) return new Response("Not found", { status: 404 })
      return new Response(html, {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      })
    }
    const file = files.get(url.pathname)
    if (file) return new Response(file, { headers: { "cache-control": "no-store" } })
    const stub = url.pathname === READ_PATH ? stubOf(request) : undefined
    if (stub !== undefined) {
      const call = parse(await request.text()) as StubReadCall
      return new Response(stringify(await runStubRead(stub, call, request.signal), "answer"), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      })
    }
    if (url.pathname.startsWith(PREFIX)) return new Response("Not found", { status: 404 })
    return (await assets.serve(request)) ?? app(request)
  }

  const handle = async (request: Request): Promise<Response> => {
    try {
      return await answer(request)
    } catch (error) {
      return new Response(failure(error), { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } })
    }
  }
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: handle })
  server.unref()
  onInterrupt(() => void server.stop(true))
  const origin = server.url.origin

  return {
    origin,
    rootDir,
    framework: options.framework,
    rootId,
    async document(mount) {
      if (typeof mount.route !== "string" || !mount.route.startsWith("/"))
        throw new DiagnosticError(
          "HAMUR_E1342",
          diagnostic("HAMUR_E1342", {
            subject: "mountSuspended route",
            rule: 'be a path starting with "/"',
            value: q(mount.route),
          }),
        )
      const stub = typeof mount.component === "string" ? undefined : mount.component
      for (const path of stub ? stubComponents(stub.routes) : [mount.component as string]) stubFile(path)
      const built = await bundle(mount.entry, stub ?? stubFile(mount.component as string))
      const id = String(++documentCount)
      if (stub) documentStubs.set(id, stub.id)
      documents.set(id, page(built, mount, id))
      return `${origin}/?mount=${id}`
    },
  }
}
