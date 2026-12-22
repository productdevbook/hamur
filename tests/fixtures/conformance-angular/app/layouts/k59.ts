import { Component, computed } from "@angular/core"
import { Outlet, injectData, injectMatches, read } from "@hamur/adapter-angular"
import { loadK59Layout } from "#server"

export const reads = { k59Layout: read(loadK59Layout) }

@Component({
  imports: [Outlet],
  template: `<div>
    <header>K59 layout</header>
    <p>K59 user: {{ layout().user }}</p>
    <p>K59 layout runs: {{ layout().runs }}</p>
    <p>K59 layout at: {{ layout().at }}</p>
    <p>K59 a runs: {{ a()?.runs ?? "none" }}</p>
    <p>K59 b runs: {{ b()?.runs ?? "none" }}</p>
    <hamur-outlet />
  </div>`,
})
export default class K59Layout {
  private readonly data = injectData(reads)
  private readonly matches = injectMatches()
  readonly layout = computed(() => this.data().k59Layout)
  readonly a = computed(() => this.matches().find((match) => match.name === "k59")?.data?.k59)
  readonly b = computed(() => this.matches().find((match) => match.name === "k59-child")?.data?.k59Child)
}
