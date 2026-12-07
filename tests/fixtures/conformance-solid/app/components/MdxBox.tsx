import type { JSX } from "@solidjs/web"

export default function MdxBox(props: { label: string; children?: JSX.Element }) {
  return (
    <div data-mdx-box={props.label}>
      <b>{props.label}</b>: {props.children}
    </div>
  )
}
