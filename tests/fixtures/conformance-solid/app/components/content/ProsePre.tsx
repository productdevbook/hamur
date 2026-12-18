import type { JSX } from "@solidjs/web"

export default function ProsePre(props: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: JSX.Element
  "data-hamur-edit"?: string
}) {
  return (
    <pre
      data-language={props.language}
      data-filename={props.filename}
      data-highlights={props.highlights?.join(",")}
      data-hamur-edit={props["data-hamur-edit"]}
    >
      {props.children}
    </pre>
  )
}
