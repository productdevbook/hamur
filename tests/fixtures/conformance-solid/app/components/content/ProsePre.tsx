import { omit } from "solid-js"
import type { JSX } from "@solidjs/web"

export default function ProsePre(props: {
  language?: string
  filename?: string
  highlights?: number[]
  code?: string
  children?: JSX.Element
  "data-hamur-edit"?: string
}) {
  const rest = omit(props, "language", "filename", "highlights", "code", "children", "data-hamur-edit")
  return (
    <pre
      {...rest}
      data-language={props.language}
      data-filename={props.filename}
      data-highlights={props.highlights?.join(",")}
      data-code={props.code}
      data-hamur-edit={props["data-hamur-edit"]}
    >
      {props.children}
    </pre>
  )
}
