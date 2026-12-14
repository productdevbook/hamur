import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2445 } from "../shared/diagnostics/server/HAMUR_E2445.ts"
/** An element `rewriteHTML` hands to a handler: the part of the runtime's `HTMLRewriter` element that every runtime that has one shares. */
export interface RewriterElement {
  readonly tagName: string
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): RewriterElement
  removeAttribute(name: string): RewriterElement
  before(content: string, options?: { html?: boolean }): RewriterElement
  after(content: string, options?: { html?: boolean }): RewriterElement
  prepend(content: string, options?: { html?: boolean }): RewriterElement
  append(content: string, options?: { html?: boolean }): RewriterElement
  replace(content: string, options?: { html?: boolean }): RewriterElement
  setInnerContent(content: string, options?: { html?: boolean }): RewriterElement
  remove(): RewriterElement
  removeAndKeepContent(): RewriterElement
}

/** A piece of text `rewriteHTML` hands to a `text` handler; a text node arrives in chunks, the last has `lastInTextNode`. */
export interface RewriterText {
  readonly text: string
  readonly lastInTextNode: boolean
  before(content: string, options?: { html?: boolean }): RewriterText
  after(content: string, options?: { html?: boolean }): RewriterText
  replace(content: string, options?: { html?: boolean }): RewriterText
  remove(): RewriterText
}

/** What `rewriteHTML` runs for one selector. */
export interface HTMLRewriterElementHandler {
  element?(element: RewriterElement): void | Promise<void>
  text?(text: RewriterText): void | Promise<void>
}

interface RuntimeRewriter {
  on(selector: string, handler: HTMLRewriterElementHandler): RuntimeRewriter
  transform(response: Response): Response
}

/** Streams `response` through the runtime's `HTMLRewriter`, one `on(selector, handler)` per entry; bun and cloudflare only, which the build checks. */
export function rewriteHTML(response: Response, handlers: Record<string, HTMLRewriterElementHandler>): Response {
  const Rewriter = (globalThis as { HTMLRewriter?: new () => RuntimeRewriter }).HTMLRewriter
  if (!Rewriter) throw new DiagnosticError(HAMUR_E2445, {})
  let rewriter = new Rewriter()
  for (const [selector, handler] of Object.entries(handlers)) rewriter = rewriter.on(selector, handler)
  return rewriter.transform(response)
}
