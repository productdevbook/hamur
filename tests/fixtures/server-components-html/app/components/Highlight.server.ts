import { HEAVY } from "../heavy.ts"

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;")

export default function Highlight({ code, lang }: { code: string; lang?: string }): string {
  return `<pre data-lang="${lang ?? ""}" data-heavy="${HEAVY.length}"><code>${escape(code)}</code></pre>`
}
