import { Component } from "@angular/core"

@Component({ selector: "app-thrower", template: `<p>Thrower</p>` })
export default class Thrower {
  constructor() {
    throw new Error("kaboom")
  }
}
