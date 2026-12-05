import { Component } from "@angular/core"
import { Link, injectApp } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { layout: "plain", middleware: [auth] } satisfies PageMeta

@Component({
  imports: [Link],
  template: `<main>
    <h1>Meta</h1>
    <p>Site: {{ site }}</p>
    <nav>
      <a hamurLink="/">Home</a> <a hamurLink="/meta?guest=1">Guest redirect</a>
    </nav>
  </main>`,
})
export default class Meta {
  readonly site = String(injectApp().siteName)
}
