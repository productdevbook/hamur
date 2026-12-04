import { Component } from "@angular/core"

@Component({
  template: `<main>
    <h1>Setup boom</h1>
  </main>`,
})
export default class SetupBoom {
  constructor() {
    throw new Error("setup secret")
  }
}
