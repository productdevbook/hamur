import { Announcer, RouteAnnouncer, useAnnouncer, useRouteAnnouncer } from "../index.ts"

export const probe: { route?: ReturnType<typeof useRouteAnnouncer>; page?: ReturnType<typeof useAnnouncer> } = {}

export default function RouteCase() {
  probe.route = useRouteAnnouncer()
  return <RouteAnnouncer />
}

export function Pinned() {
  return <RouteAnnouncer politeness="off" />
}

export function PageCase() {
  probe.page = useAnnouncer({ politeness: "assertive" })
  return <Announcer />
}
