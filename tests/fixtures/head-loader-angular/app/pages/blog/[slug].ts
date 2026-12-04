import { Component } from "@angular/core"
import { Link, injectData, injectServerSeoMeta } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ data().title }}</h1>
    <a hamurLink="/blog/a">Post a</a>
    <a hamurLink="/blog/b">Post b</a>
  </main>`,
})
export default class Post {
  readonly data = injectData<{ title: string }>()

  constructor() {
    injectServerSeoMeta(() => ({ ogTitle: `srv-og-${this.data().title}` }))
  }
}
