import type { JSX } from "@solidjs/web"

export default function Alert(props: { type: string; title?: JSX.Element; children?: JSX.Element }) {
  return (
    <div class="alert" data-type={props.type} role="note">
      <div class="alert-title">{props.title}</div>
      <div class="alert-body">{props.children}</div>
    </div>
  )
}
