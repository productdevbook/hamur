import { importSource } from "../config/imports.ts"
import { buildLogger } from "../log/index.ts"
import type { MarkdownPluginEntry } from "../markdown/options.ts"
import type { MarkdownPlugin, MarkdownPlugins } from "../markdown/plugins.ts"
import type { HamurContext } from "./context.ts"

/** `markdown.remarkPlugins` and `markdown.rehypePlugins` with the name each is shown by. */
export function markdownPlugins(hamur: HamurContext): MarkdownPlugins | undefined {
  const { markdown } = hamur.options
  const remark = pluginsOf(markdown.remarkPlugins ?? [])
  const rehype = pluginsOf(markdown.rehypePlugins ?? [])
  if (remark.length === 0 && rehype.length === 0) return undefined
  return { remark, rehype, warn: (message) => buildLogger("markdown").warn(message) }
}

function pluginsOf(entries: MarkdownPluginEntry[]): MarkdownPlugin[] {
  return entries.map((entry) => {
    const [attacher, options] = Array.isArray(entry) ? entry : [entry, undefined]
    const specifier = importSource(attacher)?.specifier ?? (attacher.name || "(anonymous)")
    return { specifier, attacher: attacher as MarkdownPlugin["attacher"], options }
  })
}
