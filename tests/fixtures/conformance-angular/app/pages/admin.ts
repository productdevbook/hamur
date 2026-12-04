import { Component } from "@angular/core"
import auth from "../middleware/auth.ts"

export const meta = { middleware: [auth] }

@Component({
  template: `<main>
    <h1>{{ title }}</h1>
  </main>`,
})
export default class Admin {
  readonly title = "Admin"
}
