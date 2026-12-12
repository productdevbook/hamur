import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K66 nav</h1>
    <p><a hamurLink="/slow">K66 go slow</a></p>
    <p><a hamurLink="/k66-brief" [prefetch]="false">K66 go brief</a></p>
    <p><a hamurLink="/about">K66 go about</a></p>
  </main>`,
})
export default class K66Nav {}
