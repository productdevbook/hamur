import { useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../../../lib/html.ts"
import { highlight } from "../../../lib/site/code.ts"
import copyCode from "../copy-code.ts?script"

/** Each code block in a panel under a bar with its language and Copy. */
export default function ProsePre({ language = "text", code = "" }: { language?: string; code?: string }): string {
  useHead({ script: [copyCode] })
  return `<div class="ds-code"><div class="ds-code-bar"><span>${escapeHtml(language)}</span><button type="button" class="ds-copy" data-copy>Copy</button></div><pre><code>${highlight(code, language)}</code></pre></div>`
}
