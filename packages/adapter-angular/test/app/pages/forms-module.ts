import { Component, inject } from "@angular/core"
import { FormsModule, NgForm } from "@angular/forms"
import { Form } from "../../../src/index.ts"
import { save } from "./form.ts"

@Component({
  selector: "hamur-form-probe",
  template: `NgForm: {{ taken ? "taken" : "none" }}`,
})
class NgFormProbe {
  readonly taken = inject(NgForm, { optional: true }) !== null
}

@Component({
  imports: [FormsModule, Form, NgFormProbe],
  template: `<form [hamurForm]="save" ngNoForm id="hamur"><hamur-form-probe /></form>
    <form [hamurForm]="save" id="angular"><hamur-form-probe /></form>`,
})
export default class FormsModulePage {
  readonly save = save
}
