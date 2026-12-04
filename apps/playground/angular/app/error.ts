import { Component } from "@angular/core"
import { clearError, injectError } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>{{ error()?.status }} {{ error()?.message }}</h1>
    <button type="button" (click)="home()">Back home</button>
  </main>`,
})
export default class ErrorPage {
  readonly error = injectError()

  home(): void {
    void clearError({ redirect: "/" })
  }
}
