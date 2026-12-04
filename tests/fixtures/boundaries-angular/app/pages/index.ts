import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Home</h1>
    <a hamurLink="/dash/broken">Dash broken</a>
    <a hamurLink="/dash/render-broken">Dash render-broken</a>
    <a hamurLink="/shop/7">Shop 7</a>
  </main>`,
})
export default class Home {}
