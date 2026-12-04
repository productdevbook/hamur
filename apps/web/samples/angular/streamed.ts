import { Component } from "@angular/core"
import { injectData, injectDeferred } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

@Component({
  template: `<main>
    <h1>{{ data().title }}</h1>
    @if (reviews.hasValue()) {
      <ul>
        @for (text of reviews.value(); track text) {
          <li>{{ text }}</li>
        }
      </ul>
    } @else if (reviews.error()) {
      <p>{{ reviews.error()?.message }}</p>
    } @else {
      <p>Loading reviews</p>
    }
  </main>`,
})
export default class Reviews {
  readonly data = injectData<{ title: string; reviews: Promise<string[]> }>()
  readonly reviews = injectDeferred(this.data().reviews)
}
