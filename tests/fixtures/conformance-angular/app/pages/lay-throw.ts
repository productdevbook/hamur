import { Component } from "@angular/core"
import { createError } from "hamur/app"

export const meta = { layout: "keep" }

@Component({
  template: `<main>
    <h1>Lay throw</h1>
  </main>`,
})
export default class LayThrow {
  constructor() {
    throw createError({ message: "lay kaboom" })
  }
}
