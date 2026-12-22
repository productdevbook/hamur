import { Component, computed } from "@angular/core"
import { Outlet, injectMatches } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Matches layout</header>
    <p>Titles: {{ titles() }}</p>
    <p>Parent loads: {{ parent()?.loads ?? "none" }}</p>
    <p>Child data: {{ json(child() ?? null) }}</p>
    <hamur-outlet />
  </div>`,
})
export default class MatchesLayout {
  private readonly matches = injectMatches()
  readonly parent = computed(() => this.matches().find((match) => match.name === "matches")?.data?.matches)
  readonly child = computed(() => this.matches().find((match) => match.name === "matches-child")?.data?.matchesChild)
  readonly titles = computed(() => [this.parent(), this.child()].flatMap((data) => data?.title ?? []).join("|"))

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
