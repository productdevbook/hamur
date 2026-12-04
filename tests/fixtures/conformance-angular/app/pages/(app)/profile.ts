import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K62 Profile</h1>
    <p><a hamurLink="/settings">K62 settings</a></p>
  </main>`,
})
export default class Profile {}
