import { Component } from "@angular/core"
import Thrower from "../components/Thrower.ts"

@Component({
  imports: [Thrower],
  template: `<main>
    <h1>Boundary</h1>
    @boundary {
      <app-thrower />
    } @error (let error = $error; let reset = $reset) {
      <p>Caught: {{ error.message }}</p>
    }
  </main>`,
})
export default class BoundaryPage {}
