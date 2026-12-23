import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

export const meta = { layout: false }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Links</h1>
    <a hamurLink="/posts/late">Post</a>
    <a hamurLink="/archive/2026?page=2">Archive</a>
  </main>`,
})
export default class Links {}
