import { Component, type Signal } from "@angular/core"
import { Outlet, injectData, injectRouteData } from "@hamur/adapter-angular"

type Runs = Signal<{ runs: number } | undefined>

@Component({
  imports: [Outlet],
  template: `<div>
    <header>K59 layout</header>
    <p>K59 user: {{ layout()?.user ?? "none" }}</p>
    <p>K59 layout runs: {{ layout()?.runs ?? "none" }}</p>
    <p>K59 layout at: {{ layout()?.at ?? "none" }}</p>
    <p>K59 a runs: {{ a()?.runs ?? "none" }}</p>
    <p>K59 b runs: {{ b()?.runs ?? "none" }}</p>
    <hamur-outlet />
  </div>`,
})
export default class K59Layout {
  readonly layout = injectData<{ user: string; runs: number; at: number } | null>()
  readonly a = injectRouteData("k59" as never) as unknown as Runs
  readonly b = injectRouteData("k59-child" as never) as unknown as Runs
}
