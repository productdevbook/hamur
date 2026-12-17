import {
  Outlet,
  useLayout,
  useLayoutSegment,
  useLayoutSegments,
  useOutletContext,
  useResolvedPath,
} from "@hamur/adapter-react"

export function Shell() {
  const section = useLayoutSegment()
  const trail = useLayoutSegments()
  const layout = useLayout()
  return (
    <nav aria-label={`${layout.name || "none"}: ${trail.join("/")}`}>
      <p>{section ?? "home"}</p>
      <Outlet context={{ section }} />
    </nav>
  )
}

export function TeamTrail() {
  const team = useLayoutSegments("team")
  return <p>{team.join(" / ") || "All teams"}</p>
}

export function Crumb() {
  const { section } = useOutletContext<{ section: string | null }>()
  return <a href={useResolvedPath("..", { relative: "route" })}>{`Back to ${section ?? "home"}`}</a>
}
