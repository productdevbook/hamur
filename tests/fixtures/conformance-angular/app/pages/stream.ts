import { Component } from "@angular/core"
import { injectData, injectDeferred, read, searchParam } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import K67Child from "../components/K67Child.ts"
import { loadStreamChild } from "#server"

export const reads = {
  child: read(loadStreamChild, { hold: searchParam("hold"), release: searchParam("release") }, { lazy: true }),
}

export const meta = { rules: { stream: true } } satisfies PageMeta

@Component({
  imports: [K67Child],
  template: `<main>
    <h1>K67 stream</h1>
    @if (child.hasValue()) {
      <k67-child [text]="child.value()" />
    } @else {
      <p id="k67-pending">K67 pending</p>
    }
  </main>`,
})
export default class Stream {
  readonly data = injectData(reads)
  readonly child = injectDeferred(this.data().child)
}
