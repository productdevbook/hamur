import { Fragment } from "react"

/** A text whose backticks mark code. */
export function Marked({ children }: { children: string }) {
  return children
    .split("`")
    .map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>))
}
