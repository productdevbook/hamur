import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K62 nav</h1>
    <p><a hamurLink="/settings">K62 settings</a></p>
    <p><a hamurLink="/profile">K62 profile</a></p>
    <p><a hamurLink="/k62-report">K62 report</a></p>
    <p><a hamurLink="/k62-plain">K62 plain</a></p>
    <p><a hamurLink="/settings/print">K62 print</a></p>
  </main>`,
})
export default class K62Nav {}
