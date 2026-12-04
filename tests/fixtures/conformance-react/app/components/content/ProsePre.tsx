import type { ReactNode } from "react"

export default function ProsePre({
  language,
  filename,
  highlights,
  children,
}: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: ReactNode
}) {
  return (
    <pre data-language={language} data-filename={filename} data-highlights={highlights?.join(",")}>
      {children}
    </pre>
  )
}
