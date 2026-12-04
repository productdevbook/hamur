import { Component } from "@angular/core"
import { injectData, injectHead, injectState } from "@hamur/adapter-angular"

@Component({
  template: `<article>
    <h1>{{ data().title }}</h1>
    <button type="button" (click)="likes.set(likes() + 1)">{{ likes() }} likes</button>
  </article>`,
})
export default class Post {
  readonly data = injectData<{ title: string }>()
  readonly likes = injectState("likes", 0)

  constructor() {
    injectHead(() => ({ title: this.data().title }))
  }
}
