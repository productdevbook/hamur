/**
 * Which components Compare shows (07 · Compare page; BN-265 question 8): the ones with an open
 * state and a popup, since 02 Events reads the open-change events and 03 the rendered popup. Pure,
 * so the Compare page's `entries` (`listCompareParams` of `server/docs.ts`) and the sitemap
 * script use it.
 */
interface PropLike {
  name: string
  kind: string
}
interface DataLike {
  parts: { name: string; props: PropLike[] }[]
}

export function isComparable(data: DataLike | null | undefined) {
  const root = data?.parts.find((p) => p.name === 'Root')
  if (!root || !data?.parts.some((p) => p.name === 'Popup')) return false
  const has = (name: string, kind: string) =>
    root.props.some((p) => p.name === name && p.kind === kind)
  return has('open', 'prop') && has('onOpenChange', 'event')
}
