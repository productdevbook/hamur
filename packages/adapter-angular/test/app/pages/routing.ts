import { Component } from "@angular/core"
import Status from "./status.ts"
import {
  Link,
  injectLayout,
  injectLayoutSegment,
  injectLayoutSegments,
  injectLink,
  injectMatches,
  injectNavigation,
  injectResolvedPath,
  injectRoute,
  injectRouteData,
  injectRouter,
  injectSearch,
} from "../../../src/index.ts"

@Component({
  imports: [Link, Status],
  template: `<main>
    <p>Path: {{ route().path }}</p>
    <p>Segment: {{ segment() }}</p>
    <p>Segments: {{ segments().join(",") }}</p>
    <p>Resolved: {{ resolved() }}</p>
    <p>Relative: {{ relative() }}</p>
    <p>Matches: {{ names() }}</p>
    <p>Data: {{ data() }}</p>
    <p>Layout: {{ layout().name }}</p>
    <p>Navigation: {{ navigation().state }}</p>
    <p>Router: {{ router.currentRoute.path }}</p>
    <p>Search: {{ page.value() }}</p>
    <p>Slot: {{ slot().href }} {{ slot().active }} {{ slot().exact }} {{ slot().pending }}</p>
    <a hamurLink="/about"><hamur-status /></a>
    <hamur-status />
  </main>`,
})
export default class Routing {
  readonly route = injectRoute()
  readonly router = injectRouter()
  readonly navigation = injectNavigation()
  readonly segment = injectLayoutSegment()
  readonly segments = injectLayoutSegments()
  readonly resolved = injectResolvedPath("child")
  readonly relative = injectResolvedPath("../up", { relative: "route" })
  readonly layout = injectLayout()
  readonly page = injectSearch((search) => (search as { page?: string }).page)
  readonly slot = injectLink("/about", { replace: true })
  private readonly matches = injectMatches()
  readonly names = () =>
    this.matches()
      .map((match) => `${match.name}=${JSON.stringify(match.data)}`)
      .join(" ")
  readonly data = injectRouteData("routing")
}
