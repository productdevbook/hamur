import { Component } from "@angular/core"
import { clearError, injectError } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Route boundary {{ error()?.status }}</h1>
    <p>{{ error()?.message }}</p>
    <button type="button" (click)="leave()">Leave</button>
  </main>`,
})
export default class BrokenError {
  readonly error = injectError()

  leave(): void {
    void clearError({ redirect: "/" })
  }
}
