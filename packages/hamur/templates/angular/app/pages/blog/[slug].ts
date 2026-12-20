import { Component } from "@angular/core"
import { Link, injectAsyncData, injectHead, injectRoute } from "@hamur/adapter-angular"
import { getPost } from "#server"

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ post.value()?.title }}</h1>
    <p>Slug: {{ route().params.slug }}</p>
    <p>Loaded at {{ post.value()?.loadedAt }}</p>
    <a hamurLink="/">Home</a>
  </main>`,
})
export default class Post {
  protected readonly route = injectRoute()
  protected readonly post = injectAsyncData(getPost, () => ({ slug: String(this.route().params["slug"]) }))

  constructor() {
    injectHead(() => ({ title: this.post.value()?.title ?? "Post" }))
  }
}
