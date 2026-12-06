import { jsx } from "@qwik.dev/core"
import { renderToStream, type RenderToStreamResult, type StreamingOptions } from "@qwik.dev/core/server"
import { manifest } from "@hamur/adapter-qwik/manifest"
import After from "./app/q5/after.tsx"
import Before from "./app/q5/before.tsx"
import Pending from "./app/q5/pending.tsx"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

const pages = { "/before": Before, "/after": After, "/pending": Pending }

export interface RenderHooks {
  write(chunk: string): void
  onBeforeFirstFlush(info: { hasCaughtError: boolean }): void
}

/** The server options of the adapter's render, the streaming options aside. */
export function render(
  path: keyof typeof pages,
  base: string,
  hooks: RenderHooks,
  streaming: StreamingOptions,
): Promise<RenderToStreamResult> {
  return renderToStream(jsx(pages[path], {}), {
    containerTagName: "hamur-app",
    base,
    qwikLoader: "inline",
    preloader: false,
    streaming,
    onBeforeFirstFlush: hooks.onBeforeFirstFlush,
    stream: { write: hooks.write },
  })
}
