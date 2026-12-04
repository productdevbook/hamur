import type { ComponentChildren } from "preact"

export default function ProsePre({
  language,
  filename,
  highlights,
  children,
}: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: ComponentChildren
}) {
  return (
    <pre data-language={language} data-filename={filename} data-highlights={highlights?.join(",")}>
      {children}
    </pre>
  )
}
