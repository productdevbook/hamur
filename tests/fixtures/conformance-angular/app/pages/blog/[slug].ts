import { Component, computed } from "@angular/core"
import { Link, injectData, injectFetch, param, read } from "@hamur/adapter-angular"
import { loadBlogSlug } from "#server"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }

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
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().blogSlug)
  readonly echo = injectFetch<{ echo: string }>(() => `/api/echo/${this.data().post}`)
  readonly blogC = { name: "blog-slug", params: { slug: "c" } } as const
}
