import type { JSX } from "@solidjs/web"

export default function GuestLayout(props: { children?: JSX.Element; collapsed?: boolean }) {
  return (
    <div>
      <header>Guest layout</header>
      <p>Collapsed {String(props.collapsed)}</p>
      {props.children}
    </div>
  )
}
