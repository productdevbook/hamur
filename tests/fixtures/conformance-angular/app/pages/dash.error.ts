import { Component } from "@angular/core"
import { clearError, injectError } from "@hamur/adapter-angular"

@Component({
  template: `<div>
    <h2>K61 dash boundary {{ error()?.status }}</h2>
    <button type="button" (click)="retry()">K61 retry</button>
  </div>`,
})
export default class DashError {
  readonly error = injectError()

  retry(): void {
    void clearError()
  }
}
