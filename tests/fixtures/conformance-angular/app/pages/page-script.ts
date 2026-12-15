import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"
import CopyButton from "../components/CopyButton.ts"
import copy from "../components/copy.ts?script"

@Component({
  imports: [CopyButton, Link],
  template: `<main>
    <h1>Page script</h1>
    <copy-button />
    <copy-button />
    <p><a hamurLink="/about">Leave page script</a></p>
  </main>`,
})
export default class PageScript {
  constructor() {
    injectHead({ script: [copy] })
  }
}
