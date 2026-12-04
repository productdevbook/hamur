import type { JSX } from "@solidjs/web"

export default function Layout(props: { title: string; children?: JSX.Element }) {
  return (
    <main>
      <h2>{props.title}</h2>
      {props.children}
    </main>
  )
}
