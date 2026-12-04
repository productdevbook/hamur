import { Link } from "../index.ts"
import type { LinkSlot } from "../index.ts"

export const probe: { slot?: LinkSlot } = {}

export default function LinkSlotCase() {
  return (
    <Link to="/b" replace scroll={false}>
      {(link: LinkSlot) => {
        probe.slot = link
        return <button onClick={link.navigate}>Go</button>
      }}
    </Link>
  )
}
