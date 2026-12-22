import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

export const meta = { layout: false }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Links</h1>
    <a hamurLink="/posts/late">Post</a>
  </main>`,
})
export default class Links {}
