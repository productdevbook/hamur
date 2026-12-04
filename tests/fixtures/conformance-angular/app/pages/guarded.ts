import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { middleware: auth } satisfies PageMeta

@Component({
  template: `<main>
    <h1>Guarded</h1>
  </main>`,
})
export default class Guarded {}
