import { Component } from "@angular/core"
import { Form } from "../../../src/index.ts"

@Component({
  imports: [Form],
  template: `<form hamurForm="/elsewhere" method="post"></form>`,
})
export default class FormPost {}
