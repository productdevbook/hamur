import type { ReactNode } from "react"

export default function ProsePre({
  language,
  filename,
  highlights,
  children,
  "data-hamur-edit": edit,
}: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: ReactNode
  "data-hamur-edit"?: string
}) {
  return (
    <pre
      data-language={language}
      data-filename={filename}
      data-highlights={highlights?.join(",")}
      data-hamur-edit={edit}
    >
      {children}
    </pre>
  )
}
