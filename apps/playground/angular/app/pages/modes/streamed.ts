import { Component } from "@angular/core"
import { injectData, injectDeferred, read } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

const getProduct = () => ({ title: "Lamp" })

const listReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

@Component({
  template: `<main>
    <h1>{{ data().product.title }}</h1>
    @if (reviews.hasValue()) {
      <ul>
        @for (text of reviews.value(); track text) {
          <li>{{ text }}</li>
        }
      </ul>
    } @else {
      <p>Loading reviews</p>
    }
  </main>`,
})
export default class Streamed {
  readonly data = injectData(reads)
  readonly reviews = injectDeferred(this.data().reviews)
}
