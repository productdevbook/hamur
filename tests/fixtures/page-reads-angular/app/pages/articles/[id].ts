import { Component } from "@angular/core"
import { Link, injectData, param, read, searchParam } from "@hamur/adapter-angular"
import { getPost } from "#server"

export const meta = { layout: "section" }

export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ data().post.title }}</h1>
    <p>View: {{ data().post.view }}</p>
    <a hamurLink="/articles/two">Next</a>
    <a hamurLink="/articles/two?view=full">Full</a>
    <a hamurLink="/articles/gone">Gone</a>
    <a hamurLink="/articles/away">Away</a>
  </main>`,
})
export default class Article {
  readonly data = injectData(reads)
}
