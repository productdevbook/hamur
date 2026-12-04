import type { JSX } from "@solidjs/web"

export default function Badge(props: { color: string; children?: JSX.Element }) {
  return (
    <span class="badge" data-color={props.color}>
      {props.children}
    </span>
  )
}
