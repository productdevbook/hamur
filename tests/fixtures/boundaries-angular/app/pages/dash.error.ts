import { Component } from "@angular/core"
import { clearError, injectError } from "@hamur/adapter-angular"

@Component({
  template: `<div>
    <h2>Dash boundary {{ error()?.status }}</h2>
    <button type="button" (click)="retry()">Retry</button>
  </div>`,
})
export default class DashError {
  readonly error = injectError()

  retry(): void {
    void clearError()
  }
}
