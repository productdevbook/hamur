import type { JSX } from "@solidjs/web"
import { Outlet, useLayoutSegment, useLayoutSegments, useOutletContext } from "../index.ts"

function seen(label: string) {
  const segment = useLayoutSegment()
  const segments = useLayoutSegments()
  return <i>{`${label}=${segment()}:${segments().join("/")}`}</i>
}

export function Root(props: { children?: JSX.Element }) {
  return (
    <div>
      {seen("layout")}
      {props.children}
    </div>
  )
}

export function Blog() {
  return (
    <div>
      {seen("blog")}
      <Outlet />
    </div>
  )
}

export function Post() {
  return <div>{seen("post")}</div>
}

export function Slotted() {
  const slots = ["team", "modal", "fallback", "nope"].map((name) => ({
    name,
    segment: useLayoutSegment(name),
    segments: useLayoutSegments(name),
  }))
  return (
    <div>
      {slots.map(({ name, segment, segments }) => (
        <i>{`${name}=${segment()}:${segments().join("/")}`}</i>
      ))}
    </div>
  )
}

export function Top() {
  return (
    <div>
      <Outlet context={{ user: "ada" }} />
    </div>
  )
}

export function Mid() {
  const value = useOutletContext<{ user: string }>()
  return (
    <div>
      <b>{value().user}</b>
      <Outlet context="inner" />
    </div>
  )
}

export function Bottom() {
  const value = useOutletContext<string>()
  return <u>{value()}</u>
}
