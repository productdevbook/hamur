import { Component, computed, type Signal } from "@angular/core"
import { Outlet, injectData, injectMatches, injectRouteData } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Matches layout</header>
    <p>Titles: {{ titles() }}</p>
    <p>Parent loads: {{ parent()?.loads ?? "none" }}</p>
    <p>Child data: {{ json(child() ?? null) }}</p>
    <p>Layout data: {{ json(data()) }}</p>
    <hamur-outlet />
  </div>`,
})
export default class MatchesLayout {
  private readonly matches = injectMatches()
  readonly titles = computed(() =>
    this.matches()
      .map((match) => (match.data as { title?: string } | null | undefined)?.title)
      .join("|"),
  )
  readonly parent = injectRouteData("matches" as never) as unknown as Signal<{ loads: number } | undefined>
  readonly child = injectRouteData("matches-child" as never) as unknown as Signal<unknown>
  readonly data = injectData()

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
