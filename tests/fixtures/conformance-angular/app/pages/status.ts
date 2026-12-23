import { Component, computed } from "@angular/core"
import { Form, injectData, read } from "@hamur/adapter-angular"
import { actionStatus, loadStatus } from "#server"
import SubmitButton from "../components/SubmitButton.ts"

export const reads = { status: read(loadStatus) }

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
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().status)
}
