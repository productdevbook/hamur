import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { loadParentChild } from "#server"

export const reads = { page: read(loadParentChild) }

@Component({ template: `<p>Child data: {{ data().page.child }}</p>` })
export default class Child {
  readonly data = injectData(reads)
}
