import { Component } from "@angular/core"
import { createError } from "hamur/app"

@Component({ selector: "setup-thrower", template: `<p>Setup thrower</p>` })
export default class SetupThrower {
  constructor() {
    throw createError({ status: 404, message: "setup missing" })
  }
}
