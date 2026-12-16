import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"
import copy from "./copy.ts?script"

@Component({
  selector: "copy-button",
  template: `<button type="button" data-copy="">Copy</button>`,
})
export default class CopyButton {
  constructor() {
    injectHead({ script: [copy] })
  }
}
