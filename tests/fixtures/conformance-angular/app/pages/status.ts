import { Component } from "@angular/core"
import { Form, injectData } from "@hamur/adapter-angular"
import { actionStatus } from "#server"
import SubmitButton from "../components/SubmitButton.ts"

@Component({
  imports: [Form, SubmitButton],
  template: `<main>
    <h1>Status</h1>
    <p>Saved: {{ data().saved }}</p>
    <form [hamurForm]="actionStatus">
      <input name="title" value="x" />
      <submit-button />
    </form>
  </main>`,
})
export default class Status {
  readonly actionStatus = actionStatus
  readonly data = injectData<{ saved: number }>()
}
