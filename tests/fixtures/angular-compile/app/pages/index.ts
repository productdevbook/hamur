import { Component, signal } from "@angular/core"

@Component({
  template: `<h1>Angular compile</h1>
    @if (shown()) {
      <p>Compiled ahead of time</p>
    }`,
})
export default class Index {
  readonly shown = signal(true)
}
