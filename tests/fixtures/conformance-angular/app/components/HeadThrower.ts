import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"

@Component({ selector: "head-thrower", template: `<p>Thrower</p>` })
export default class HeadThrower {
  constructor() {
    injectHead({ meta: [{ name: "k32-leak" }] })
    throw new Error("kaboom")
  }
}
