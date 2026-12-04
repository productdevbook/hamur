import { Component } from "@angular/core"
import { Link, injectData, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Post {{ route().params["slug"] }}</h1>
    <p>Route: {{ route().path }}</p>
    <p>Data: {{ data().title }} at {{ data().at }}</p>
    <nav>
      <a hamurLink="/">Home</a> <a hamurLink="/blog/hello">hello</a> <a hamurLink="/blog/world">world</a>
    </nav>
  </main>`,
})
export default class BlogPost {
  readonly route = injectRoute()
  readonly data = injectData<{ title: string; at: number }>()
}
