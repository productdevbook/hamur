import { Component } from "@angular/core"
import { Link, injectData, injectFetch } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Post: {{ data().post }}</h1>
    <p>Echo: {{ echo.value()?.echo ?? "loading" }}</p>
    <a hamurLink="/blog/b">Blog b</a>
    <a [hamurLink]="blogC">Blog c</a>
  </main>`,
})
export default class BlogSlug {
  readonly data = injectData<{ post: string }>()
  readonly echo = injectFetch<{ echo: string }>(() => `/api/echo/${this.data().post}`)
  readonly blogC = { name: "blog-slug", params: { slug: "c" } } as const
}
