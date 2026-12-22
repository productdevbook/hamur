import { Component, computed } from "@angular/core"
import { Link, Outlet, injectMatches } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <p>Parent</p>
    <p>Parent data: {{ json(data()) }}</p>
    <p><a hamurLink="/nested/child">Child</a></p>
    <p><a hamurLink="/nested">Parent</a></p>
    <hamur-outlet />
  </section>`,
})
export default class Nested {
  private readonly matches = injectMatches()
  readonly data = computed(() => this.matches().find((match) => match.name === "nested")?.data ?? null)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
