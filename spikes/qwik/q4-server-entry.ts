import { jsx } from "@qwik.dev/core"
import { renderToStream } from "@qwik.dev/core/server"
import { manifest } from "@hamur/adapter-qwik/manifest"
import Blog from "./app/q4/layouts/blog.tsx"
import Docs from "./app/q4/layouts/docs.tsx"
import Shell from "./app/q4/layouts/shell.tsx"
import PageA from "./app/q4/pages/a.tsx"
import PageB from "./app/q4/pages/b.tsx"
import Root from "./app/q4/root.tsx"

;(globalThis as { __QWIK_MANIFEST__?: unknown }).__QWIK_MANIFEST__ = manifest

const routes = { "/a": [Shell, Docs, PageA], "/b": [Shell, Blog, PageB] }

export async function render(path: keyof typeof routes, base: string): Promise<string> {
  let html = ""
  await renderToStream(jsx(Root, { tree: routes[path], path }), {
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
  return html
}
