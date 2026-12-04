import { Component } from "@angular/core"
import Thrower from "./thrower.ts"

@Component({
  imports: [Thrower],
  template: `<main>
    <h1>Boundary</h1>
    @boundary {
      <test-thrower />
    } @error (let error = $error; let reset = $reset) {
      <p>Caught: {{ error.message }}</p>
    }
  </main>`,
})
export default class Boundary {}
