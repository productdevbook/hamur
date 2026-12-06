import { jsx } from "@qwik.dev/core"
import { renderToStream, versions } from "@qwik.dev/core/server"
import { manifest } from "@hamur/adapter-qwik/manifest"
import Page from "./app/pages/index.tsx"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

export { versions }

export async function render(base: string): Promise<{ html: string; flushes: number }> {
  let html = ""
  const result = await renderToStream(jsx(Page, {}), {
    containerTagName: "hamur-app",
    base,
    qwikLoader: "inline",
    preloader: false,
    stream: {
      write(chunk) {
        html += chunk
      },
    },
  })
  return { html, flushes: result.flushes }
}
