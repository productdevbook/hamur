import { Component } from "@angular/core"
import { injectData, injectDeferred, read } from "@hamur/adapter-angular"
import K67Child from "../components/K67Child.ts"
import { loadStreamOffChild } from "#server"

export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }

@Component({
  imports: [K67Child],
  template: `<main>
    <h1>K67 stream off</h1>
    @if (child.hasValue()) {
      <k67-child [text]="child.value()" />
    } @else {
      <p id="k67-pending">K67 pending</p>
    }
  </main>`,
})
export default class StreamOff {
  readonly data = injectData(reads)
  readonly child = injectDeferred(this.data().child)
}
