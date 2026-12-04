import { Component } from "@angular/core"
import { Navigate } from "@hamur/adapter-angular"

@Component({
  imports: [Navigate],
  template: `<main>
    <h1>Navigate</h1>
    <hamur-navigate to="/about" />
  </main>`,
})
export default class NavigatePage {}
