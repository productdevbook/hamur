import { HEAVY } from "../heavy.ts"

export default function Highlight({ code, lang }: { code: string; lang?: string }) {
  return (
    <pre data-lang={lang} data-heavy={HEAVY.length}>
      <code>{code}</code>
    </pre>
  )
}
