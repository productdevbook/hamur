import { HEAVY } from "../heavy.ts"

let renders = 0

export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value: unknown) =>
      typeof (value as { code?: unknown }).code === "string"
        ? { value }
        : { issues: [{ message: "code must be a string", path: ["code"] }] },
  },
}

export default function Highlight({ code, lang }: { code: string; lang?: string }) {
  renders += 1
  return (
    <pre data-lang={lang} data-heavy={HEAVY.length} data-render={renders}>
      <code>{code}</code>
    </pre>
  )
}
