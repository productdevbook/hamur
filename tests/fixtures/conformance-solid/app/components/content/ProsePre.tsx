import type { JSX } from "@solidjs/web"

export default function ProsePre(props: {
  language?: string
  filename?: string
  highlights?: number[]
  children?: JSX.Element
}) {
  return (
    <pre data-language={props.language} data-filename={props.filename} data-highlights={props.highlights?.join(",")}>
      {props.children}
    </pre>
  )
}
