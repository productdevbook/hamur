import { Component } from "@angular/core"
import { Link, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K62 Settings</h1>
    <p>K62 groups: {{ route().groups.join(",") }}</p>
    <p><a hamurLink="/profile">K62 profile</a></p>
  </main>`,
})
export default class Settings {
  readonly route = injectRoute()
}
