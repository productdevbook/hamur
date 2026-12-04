import { Component } from "@angular/core"
import { injectFormStatus } from "@hamur/adapter-angular"

@Component({
  selector: "submit-button",
  template: `<button [disabled]="status().pending">Save</button>
    <p>Form pending: {{ status().pending }}</p>
    <p>Form action: {{ status().action ?? "none" }}</p>`,
})
export default class SubmitButton {
  readonly status = injectFormStatus()
}
