import { Component } from "@angular/core"
import ThrowerKind from "./thrower-kind.ts"

@Component({
  imports: [ThrowerKind],
  template: `<main>
    @boundary {
      <test-thrower-kind />
    } @error (let error = $error; let reset = $reset) {
      <p>Caught: {{ error.message }} {{ status(error) }}</p>
    }
  </main>`,
})
export default class BoundaryKind {
  status(error: unknown): unknown {
    return (error as { status?: unknown }).status
  }
}
