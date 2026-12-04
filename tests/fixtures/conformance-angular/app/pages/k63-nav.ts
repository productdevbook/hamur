import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K63 nav</h1>
    <p><a hamurLink="/items/12">K63 integer</a></p>
    <p><a hamurLink="/items/abc">K63 slug</a></p>
    <p><a hamurLink="/k63-validate/12">K63 validate ok</a></p>
    <p><a hamurLink="/k63-validate/abc">K63 validate refused</a></p>
    <p><a hamurLink="/k63-params/12">K63 params ok</a></p>
    <p><a hamurLink="/k63-params/abc">K63 params refused</a></p>
  </main>`,
})
export default class K63Nav {}
