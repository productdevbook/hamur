import type { ComponentChildren } from "preact"

export default function ProsePre({
  language,
  filename,
  highlights,
  code,
  children,
  "data-hamur-edit": edit,
  ...rest
}: {
  language?: string
  filename?: string
  highlights?: number[]
  code?: string
  children?: ComponentChildren
  "data-hamur-edit"?: string
}) {
  return (
    <pre
      {...rest}
      data-language={language}
      data-filename={filename}
      data-highlights={highlights?.join(",")}
      data-code={code}
      data-hamur-edit={edit}
    >
      {children}
    </pre>
  )
}
