import { Component } from "@angular/core"
import { AuthState, injectUserSession } from "@hamur/auth/angular"

@Component({
  imports: [AuthState],
  template: `@if (session.loggedIn()) {
      <button type="button" (click)="session.clear()">Log out {{ session.user()?.name }}</button>
    } @else {
      <a href="/login">Log in</a>
    }
    <hamur-auth-state #state>
      <p placeholder>Loading session</p>
      <p>{{ state.loggedIn() ? "Welcome " + state.user()?.name : "Logged out" }}</p>
    </hamur-auth-state>`,
})
export default class UserMenu {
  readonly session = injectUserSession()
}
