import { Component } from "@angular/core"
import { createError } from "hamur/app"

@Component({
  template: `<main>
    <h1>Setup throw</h1>
  </main>`,
})
export default class SetupThrow {
  constructor() {
    throw createError({ status: 418, message: "setup teapot" })
  }
}
