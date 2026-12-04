import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K61 nav</h1>
    <p><a hamurLink="/dash/broken">K61 broken</a></p>
    <p><a hamurLink="/dash/render-broken">K61 render broken</a></p>
    <p><a hamurLink="/dash/redirects">K61 redirects</a></p>
    <p><a hamurLink="/dash/fatal">K61 fatal</a></p>
    <p><a hamurLink="/shop/7">K61 shop</a></p>
    <p><a hamurLink="/slow">K61 slow</a></p>
  </main>`,
})
export default class K61Nav {}
