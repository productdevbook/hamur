import { Component } from "@angular/core"
import { Link, Outlet, onAfterNavigate, onBeforeNavigate, onNavigate } from "@hamur/adapter-angular"
import type { Navigation } from "@hamur/adapter-angular"

const log = (kind: string) => (navigation: Navigation) => {
  const target = window as { __navLog?: string[]; __navCancel?: boolean }
  ;(target.__navLog ??= []).push(`${kind}:${navigation.type}`)
  if (kind === "before" && target.__navCancel) navigation.cancel()
}

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>Hooks</h1>
    <p><a hamurLink="/navhooks">Hooks home</a></p>
    <p><a hamurLink="/navhooks/b">Hooks B</a></p>
    <hamur-outlet />
  </section>`,
})
export default class Navhooks {
  constructor() {
    onBeforeNavigate(log("before"))
    onNavigate(log("navigate"))
    onAfterNavigate(log("after"))
  }
}
