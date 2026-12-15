import { Component } from "@angular/core"
import CopyButton from "../components/CopyButton.ts"

@Component({
  imports: [CopyButton],
  template: `<main>
    <h1>Page script static</h1>
    <copy-button />
    <copy-button />
  </main>`,
})
export default class PageScriptStatic {}
