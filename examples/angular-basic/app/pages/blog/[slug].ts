import { Component } from "@angular/core"
import { Link, injectData, injectHead, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ data().title }}</h1>
    <p>Slug: {{ route().params["slug"] }}</p>
    <p>Loaded at {{ data().loadedAt }}</p>
    <a hamurLink="/">Home</a>
  </main>`,
})
export default class BlogSlug {
  readonly route = injectRoute()
  readonly data = injectData<{ title: string; loadedAt: string }>()

  constructor() {
    injectHead(() => ({ title: this.data().title }))
  }
}
