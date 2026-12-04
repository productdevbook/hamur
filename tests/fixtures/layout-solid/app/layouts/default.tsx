import type { JSX } from "@solidjs/web"

export default function DefaultLayout(props: { children?: JSX.Element }) {
  return (
    <div>
      <header>Default layout</header>
      {props.children}
    </div>
  )
}
