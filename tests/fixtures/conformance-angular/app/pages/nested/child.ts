import { Component, computed } from "@angular/core"
import { injectRoute, read } from "@hamur/adapter-angular"
import { loadNestedChild } from "#server"

export const reads = { nestedChild: read(loadNestedChild) }

@Component({
  template: `<div>
    <p>Child</p>
    <p>Matched: {{ matched() }}</p>
    <pre>{{ json() }}</pre>
  </div>`,
})
export default class Child {
  readonly route = injectRoute()
  readonly matched = computed(() =>
    this.route()
      .matched.map((match) => `${match.name}:${match.path}`)
      .join(","),
  )
  readonly json = computed(() => JSON.stringify(this.route().matched))
}
