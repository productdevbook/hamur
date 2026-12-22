import { Component } from "@angular/core"
import { injectData, param, read } from "@hamur/adapter-angular"
import { TPipe } from "@hamur/i18n/angular"
import { loadPostsId } from "#server"

export const reads = { post: read(loadPostsId, { id: param("id") }) }

@Component({
  imports: [TPipe],
  template: `<main>
    <h1>{{ "posts.title" | t }}</h1>
    <p>Post {{ data().post.id }}</p>
    <p>Loader: {{ data().post.greeting }}</p>
  </main>`,
})
export default class Post {
  protected readonly data = injectData(reads)
}
