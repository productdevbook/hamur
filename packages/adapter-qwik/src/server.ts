import { type FunctionComponent, jsx } from "@qwik.dev/core"
import { isDev } from "@qwik.dev/core/build"
import { type RenderToStreamOptions, renderToStream } from "@qwik.dev/core/server"
import { manifest, publicPath } from "@hamur/adapter-qwik/manifest"
import { appGlobal, cspHash, setAdapterInstance } from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import { HamurQwikApp } from "./app.tsx"
import { pushAppHost } from "./app-host.ts"
import { renderBase } from "./base.ts"
import { settleCaught, shownError } from "./boundary.tsx"
import { headSeed } from "./head-entries.ts"
import { COMPONENT_REFUSAL, pageRefusal, renderScriptFree } from "./script-free.ts"
import { assertSerializable } from "./serializable.ts"
import { executedScripts } from "./scripts.ts"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

const baseOf = (ctx: Pick<RenderContext, "app" | "baseURL">): string =>
  renderBase(
    publicPath,
    ctx.baseURL,
    ctx.app.config.runtimeApp?.buildAssetsDir ?? "/_hamur/",
    globalThis.process?.env ?? {},
  )

/**
 * The build's chunk importer until the client's entry defines its own: a segment a click loads before the client started calls it for
 * each `import()` it makes, and the entry still loads on the first link event.
 */
const IMPORTER = `globalThis[${JSON.stringify(appGlobal("_import"))}]??=(promise)=>promise`

const importerScript = (nonce?: string): string =>
  isDev
    ? ""
    : `<script${nonce ? ` nonce="${nonce.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : ""}>${IMPORTER}</script>`

/** Under `hamur dev` a segment has no chunk: each symbol is the dev server's `/_hamur/qwik/<symbol>.js`, answered from the page's registry. */
const devSymbols = (baseURL: string): Pick<RenderToStreamOptions, "symbolMapper"> =>
  isDev ? { symbolMapper: (symbol) => [symbol, `${baseURL}_hamur/qwik/${symbol}.js`] } : {}

/**
 * A symbol the client build has no chunk for is a server-only component's own: it is written with the chunk `_`, as nothing
 * resumes it, instead of failing the page's state with no chunk for the symbol.
 */
const serverOnlySymbols: Pick<RenderToStreamOptions, "symbolMapper"> = isDev
  ? {}
  : { symbolMapper: (symbol, mapper) => mapper?.[symbol.slice(symbol.lastIndexOf("_") + 1)] ?? [symbol, "_"] }

function options(ctx: RenderContext): Omit<RenderToStreamOptions, "stream"> {
  return {
    containerTagName: "hamur-app",
    base: baseOf(ctx),
    ...devSymbols(ctx.baseURL),
    ...serverOnlySymbols,
    serverData: { hamur: ctx, ...(ctx.nonce ? { nonce: ctx.nonce } : {}) },
    qwikLoader: "inline",
    preloader: false,
    streaming: { outOfOrder: true },
    transformError: shownError(ctx.app),
  }
}

async function toString(node: Parameters<typeof renderToStream>[0], options: Omit<RenderToStreamOptions, "stream">) {
  let html = ""
  const { hasCaughtError = false } = await renderToStream(node, {
    ...options,
    stream: { write: (chunk) => void (html += chunk) },
  })
  return { html, hasCaughtError }
}

/**
 * The page as a string, rendered in full before anything is answered: what the boundaries caught anywhere in it sets the
 * status, and an error no boundary shows throws, so the core answers with its error page or the redirect.
 */
async function toText(ctx: RenderContext, extra: Partial<RenderToStreamOptions> = {}): Promise<string> {
  const { html, hasCaughtError } = await toString(jsx(HamurQwikApp as FunctionComponent<Record<string, unknown>>, {}), {
    ...options(ctx),
    ...extra,
  })
  const failed = settleCaught(ctx, hasCaughtError)
  if (failed) throw failed.error
  return html
}

/** The keys of the async data entries running now, but a `lazy` entry's. */
const runningData = (ctx: RenderContext): string[] =>
  ctx.app.asyncData
    .keys()
    .filter((key) => ctx.app.asyncData.get(key)?.status === "pending" && !ctx.app.asyncData.isLazy(key))

/**
 * The body as a stream from Qwik's first write, held while the render waits on async data: the status and the boundaries
 * the data leads to (a catch-all page that finds no entry) still set the answer. A write while the data it held for still
 * runs means the render does not wait on that data, and ends the hold. A render that fails before the answer, or whose error
 * no boundary shows before it, throws here, so the core answers with its error page or the redirect; Qwik's further output
 * is dropped.
 */
function toStream(ctx: RenderContext, head: string): Promise<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({
    start(opened) {
      controller = opened
      if (head) opened.enqueue(encoder.encode(head))
    },
  })
  const { transformError, ...rest } = options(ctx)
  return new Promise((resolve, reject) => {
    let answered = false
    let failed: { error: unknown } | undefined
    let held: string[] = []
    let waited: string[] = []
    let caught = false
    const answer = () => {
      failed = settleCaught(ctx, caught)
      if (failed) return reject(failed.error)
      answered = true
      for (const chunk of held) controller.enqueue(encoder.encode(chunk))
      held = []
      resolve(body)
    }
    renderToStream(jsx(HamurQwikApp as FunctionComponent<Record<string, unknown>>, {}), {
      ...rest,
      // Qwik calls it on the server only to render a `Catch`'s fallback, so it marks a caught error as it happens.
      transformError(error) {
        caught = true
        return transformError?.(error)
      },
      onBeforeFirstFlush({ hasCaughtError }) {
        caught ||= hasCaughtError
      },
      stream: {
        write(chunk) {
          if (failed) return
          if (answered) return controller.enqueue(encoder.encode(chunk))
          held.push(chunk)
          if (waited.some((key) => ctx.app.asyncData.get(key)?.status === "pending")) return answer()
          // Qwik renders a component again before its wait on the data ends, so a write follows what the settled data led to.
          waited = runningData(ctx)
          if (!waited.length) answer()
        },
      },
    }).then(
      ({ hasCaughtError = false }) => {
        caught ||= hasCaughtError
        if (!answered && !failed) answer()
        if (failed) return
        const seed = headSeed(ctx.head)
        if (seed) controller.enqueue(encoder.encode(seed))
        controller.close()
      },
      (error: unknown) => {
        if (failed) return
        if (!answered) return reject(error)
        controller.error(error)
      },
    )
  })
}

/** The page in a `hamur-app` container that resumes through the inline qwikloader, after the script defining the chunk importer. */
export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  assertSerializable(ctx.payload, ctx.url.pathname)
  pushAppHost(ctx.head, true)
  if (ctx.route.meta.scripts === false) {
    const once = () => toText(ctx, { qwikLoader: "never", streaming: { outOfOrder: false } })
    return { body: await renderScriptFree(ctx, once, pageRefusal(ctx.url.pathname)) }
  }
  const importer = importerScript(ctx.nonce)
  if (ctx.stream && !ctx.scriptHashes) return { body: await toStream(ctx, importer) }
  const html = importer + (await toText(ctx)) + headSeed(ctx.head)
  if (ctx.scriptHashes) for (const text of executedScripts(html)) ctx.scriptHashes.push(await cspHash(text))
  return { body: html }
}

/** `component` alone in a `hamur-component` container with no script: such output never resumes. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string }> {
  const once = async () => {
    const { html } = await toString(jsx(component as FunctionComponent<Record<string, unknown>>, props), {
      containerTagName: "hamur-component",
      base: baseOf(ctx),
      serverData: { hamur: ctx },
      qwikLoader: "never",
      preloader: false,
      streaming: { outOfOrder: false },
      ...serverOnlySymbols,
      transformError: shownError(ctx.app),
    })
    return html
  }
  return { html: await renderScriptFree(ctx, once, COMPONENT_REFUSAL) }
}
