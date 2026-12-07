import { type FunctionComponent, jsx } from "@qwik.dev/core"
import { isDev } from "@qwik.dev/core/build"
import { type RenderToStreamOptions, renderToStream } from "@qwik.dev/core/server"
import { manifest, publicPath } from "@hamur/adapter-qwik/manifest"
import { appGlobal, cspHash, publicError } from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { HamurQwikApp } from "./app.tsx"
import { renderBase } from "./base.ts"
import { COMPONENT_REFUSAL, pageRefusal, renderScriptFree } from "./script-free.ts"
import { assertSerializable } from "./serializable.ts"
import { executedScripts } from "./scripts.ts"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

/** What a boundary shows for `error`: the core's mask of a server render, as its error page shows it. */
const shownError = (app: AppContext) => (error: unknown) => {
  const shown = publicError(app, error)
  if (shown instanceof Error) return shown
  const message = (shown as { message?: unknown } | null)?.message
  return new Error(typeof message === "string" ? message : String(shown))
}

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

function options(ctx: RenderContext): Omit<RenderToStreamOptions, "stream"> {
  return {
    containerTagName: "hamur-app",
    base: baseOf(ctx),
    ...devSymbols(ctx.baseURL),
    serverData: { hamur: ctx, ...(ctx.nonce ? { nonce: ctx.nonce } : {}) },
    qwikLoader: "inline",
    preloader: false,
    streaming: { outOfOrder: true },
    transformError: shownError(ctx.app),
  }
}

async function toString(node: Parameters<typeof renderToStream>[0], options: Omit<RenderToStreamOptions, "stream">) {
  let html = ""
  await renderToStream(node, { ...options, stream: { write: (chunk) => void (html += chunk) } })
  return html
}

const toText = (ctx: RenderContext, extra: Partial<RenderToStreamOptions> = {}): Promise<string> =>
  toString(jsx(HamurQwikApp as FunctionComponent<Record<string, unknown>>, {}), { ...options(ctx), ...extra })

/**
 * The body as a stream once Qwik flushed for the first time; a render that fails before it throws here, so the core answers
 * with its error page or the redirect.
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
  return new Promise((resolve, reject) => {
    let flushed = false
    renderToStream(jsx(HamurQwikApp as FunctionComponent<Record<string, unknown>>, {}), {
      ...options(ctx),
      stream: {
        write(chunk) {
          controller.enqueue(encoder.encode(chunk))
          if (!flushed) {
            flushed = true
            resolve(body)
          }
        },
      },
    }).then(
      () => {
        controller.close()
        resolve(body)
      },
      (error: unknown) => {
        if (!flushed) return reject(error)
        controller.error(error)
      },
    )
  })
}

/** The page in a `hamur-app` container that resumes through the inline qwikloader, after the script defining the chunk importer. */
export async function render(ctx: RenderContext): Promise<RenderResult> {
  assertSerializable(ctx.payload, ctx.url.pathname)
  if (ctx.route.meta.scripts === false) {
    const once = () => toText(ctx, { qwikLoader: "never", streaming: { outOfOrder: false } })
    return { body: await renderScriptFree(ctx, once, pageRefusal(ctx.url.pathname)) }
  }
  const importer = importerScript(ctx.nonce)
  if (ctx.stream && !ctx.scriptHashes) return { body: await toStream(ctx, importer) }
  const html = importer + (await toText(ctx))
  if (ctx.scriptHashes) for (const text of executedScripts(html)) ctx.scriptHashes.push(await cspHash(text))
  return { body: html }
}

/** `component` alone in a `hamur-component` container with no script: such output never resumes. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string }> {
  const once = () =>
    toString(jsx(component as FunctionComponent<Record<string, unknown>>, props), {
      containerTagName: "hamur-component",
      base: baseOf(ctx),
      serverData: { hamur: ctx },
      qwikLoader: "never",
      preloader: false,
      streaming: { outOfOrder: false },
      transformError: shownError(ctx.app),
    })
  return { html: await renderScriptFree(ctx, once, COMPONENT_REFUSAL) }
}
