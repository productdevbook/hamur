import { jsx, type FunctionComponent } from "@qwik.dev/core"
import { renderToStream } from "@qwik.dev/core/server"
import { manifest } from "@hamur/adapter-qwik/manifest"
import type { RenderContext, RenderResult } from "hamur/adapter"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

/** Renders the page level alone into a `hamur-app` container that resumes through the inline qwikloader. */
export async function render(ctx: RenderContext): Promise<RenderResult> {
  const page = ctx.tree.components.at(-1)
  if (!page) return { body: "" }
  let html = ""
  await renderToStream(jsx(page.component as FunctionComponent<Record<string, unknown>>, page.props ?? {}), {
    containerTagName: "hamur-app",
    base: `${ctx.baseURL}_hamur/`,
    qwikLoader: "inline",
    preloader: false,
    stream: {
      write(chunk) {
        html += chunk
      },
    },
  })
  return { body: html }
}
