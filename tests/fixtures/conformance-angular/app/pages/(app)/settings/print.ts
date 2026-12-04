import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { parents: false } satisfies PageMeta

@Component({
  template: `<main>
    <h1>K62 Print</h1>
  </main>`,
})
export default class Print {}
