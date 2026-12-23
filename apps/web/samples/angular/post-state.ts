import { Component } from "@angular/core"
import { injectData, injectHead, injectState, param, read } from "@hamur/adapter-angular"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

@Component({
  template: `<article>
    <h1>{{ data().post.title }}</h1>
    <button type="button" (click)="likes.set(likes() + 1)">{{ likes() }} likes</button>
  </article>`,
})
export default class Post {
  readonly data = injectData(reads)
  readonly likes = injectState("likes", 0)

  constructor() {
    injectHead(() => ({ title: this.data().post.title }))
  }
}
