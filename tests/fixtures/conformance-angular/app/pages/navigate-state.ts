import { Component } from "@angular/core"
import { Navigate } from "@hamur/adapter-angular"

@Component({
  imports: [Navigate],
  template: `<main>
    <h1>Navigate state</h1>
    <hamur-navigate to="/navigate-state-target" [state]="{ from: 'old' }" />
  </main>`,
})
export default class NavigateStatePage {}
