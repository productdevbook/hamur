import type { JSX } from "@solidjs/web"

export function Alert(props: { type: string; title?: JSX.Element; children?: JSX.Element }) {
  return (
    <div data-type={props.type}>
      <div class="title">{props.title}</div>
      <div class="body">{props.children}</div>
    </div>
  )
}

export function Badge(props: { color: string; children?: JSX.Element }) {
  return <span data-color={props.color}>{props.children}</span>
}
