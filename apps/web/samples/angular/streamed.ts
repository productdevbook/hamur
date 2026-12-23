import { Component } from "@angular/core"
import { injectData, injectDeferred, read } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import { getProduct, getReviews } from "#server"

export const meta = { rules: { stream: true } } satisfies PageMeta
export const reads = {
  product: read(getProduct, { id: "lamp" }),
  reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
}

@Component({
  template: `<main>
    <h1>{{ data().product.name }}</h1>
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
  readonly data = injectData(reads)
  readonly reviews = injectDeferred(this.data().reviews)
}
