import { Component } from "@angular/core"
import { Link, injectData, injectHead, injectServerSeoMeta, param, read } from "@hamur/adapter-angular"

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ data().post.title }}</h1>
    <a hamurLink="/blog/a">Post a</a>
    <a hamurLink="/blog/b">Post b</a>
  </main>`,
})
export default class Post {
  readonly data = injectData(reads)

  constructor() {
    injectHead(() => ({ title: this.data().post.title }))
    injectServerSeoMeta(() => ({ ogTitle: `srv-og-${this.data().post.title}` }))
  }
}
