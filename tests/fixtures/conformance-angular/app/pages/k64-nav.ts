import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K64 nav</h1>
    <p><a hamurLink="/k64-fade">K64 go fade</a></p>
    <p><a hamurLink="/k64-vt">K64 go view transition</a></p>
    <p><a hamurLink="/about">K64 go about</a></p>
  </main>`,
})
export default class K64Nav {}
