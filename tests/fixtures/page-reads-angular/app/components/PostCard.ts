import { Component, input } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  selector: "post-card",
  imports: [Link],
  template: `<main>
    <h1>{{ post().title }}</h1>
    <p>View: {{ post().view }}</p>
    <a hamurLink="/cards/second">Second card</a>
  </main>`,
})
export default class PostCard {
  readonly post = input.required<{ title: string; view: string }>()
}
