import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

export const meta = { viewTransition: true } satisfies PageMeta

@Component({
  imports: [Link],
  template: `<main>
    <h1 id="k64-vt">K64 view transition</h1>
    <p><a hamurLink="/k64-vt?step=2">K64 step two</a></p>
  </main>`,
})
export default class K64Vt {}
