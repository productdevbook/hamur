import { getQwikLoaderScript } from "@qwik.dev/core/server"
import type { Head } from "hamur/app"

/**
 * Qwik writes an inline loader at a flush point of the stream, so on a long page it lands in the page's content. The adapter
 * renders with Qwik's own loader off and puts the same script, with the same attributes, in the document's head: the head
 * gives it the request's nonce, and a hash document lists its hash. It stays in the document after hydration.
 */
export function pushQwikLoader(head: Head): void {
  head.push(
    { script: [{ id: "qwikloader", type: "module", async: "", innerHTML: getQwikLoaderScript() }] },
    { layer: "base", server: true },
  )
}
