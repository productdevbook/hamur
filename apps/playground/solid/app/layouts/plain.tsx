import type { JSX } from "@solidjs/web"

export default function PlainLayout(props: { children?: JSX.Element }) {
  return (
    <div>
      <header>Plain layout</header>
      {props.children}
    </div>
  )
}
