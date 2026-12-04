import { useLink } from "../index.ts"
import type { LinkSlot } from "../index.ts"

export const probe: { slot?: LinkSlot } = {}

function MyButtonLink(props: { to: string }) {
  const link = useLink(() => props.to, { replace: true })
  probe.slot = link()
  return <a {...link().attrs}>Go</a>
}

export default function UseLinkCase() {
  return <MyButtonLink to="/about" />
}
