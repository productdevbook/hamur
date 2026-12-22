import { Component } from "@angular/core"
import { Link, injectData, injectHead, injectRoute, param, read } from "@hamur/adapter-angular"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ data().post.title }}</h1>
    <p>Slug: {{ route().params.slug }}</p>
    <p>Loaded at {{ data().post.loadedAt }}</p>
    <a hamurLink="/">Home</a>
  </main>`,
})
export default class Post {
  protected readonly route = injectRoute()
  protected readonly data = injectData(reads)

  constructor() {
    injectHead(() => ({ title: this.data().post.title }))
  }
}
