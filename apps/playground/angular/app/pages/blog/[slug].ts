import { Component } from "@angular/core"
import { Link, injectData, injectRoute, param, read } from "@hamur/adapter-angular"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Post {{ route().params["slug"] }}</h1>
    <p>Route: {{ route().path }}</p>
    <p>Data: {{ data().post.title }} at {{ data().post.at }}</p>
    <nav>
      <a hamurLink="/">Home</a> <a hamurLink="/blog/hello">hello</a> <a hamurLink="/blog/world">world</a>
    </nav>
  </main>`,
})
export default class BlogPost {
  readonly route = injectRoute()
  readonly data = injectData(reads)
}
