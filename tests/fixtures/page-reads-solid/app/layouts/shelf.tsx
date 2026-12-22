import { read } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

export default function ShelfLayout(props: { children?: JSX.Element }) {
  return (
    <div>
      <header>Shelf</header>
      {props.children}
    </div>
  )
}
