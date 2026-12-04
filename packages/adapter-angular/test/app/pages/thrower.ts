import { Component } from "@angular/core"

@Component({ selector: "test-thrower", template: `<p>Thrower</p>` })
export default class Thrower {
  constructor() {
    throw new Error("kaboom")
  }
}
