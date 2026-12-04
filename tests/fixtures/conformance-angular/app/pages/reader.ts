import { Component, signal } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <button type="button" (click)="show.set(!show())">Toggle</button>
    @if (show()) {
      <p>Reader: {{ data.value() ?? "none" }}</p>
    }
  </main>`,
})
export default class Reader {
  readonly show = signal(true)
  readonly data = injectFetch<number>("/api/n")
}
