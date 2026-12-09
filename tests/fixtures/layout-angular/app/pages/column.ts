import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"

export const meta = { layout: "column" }

const STYLE =
  "body{margin:0;display:flex;flex-direction:column;min-height:100vh}#__hamur{display:flex;flex-direction:column;flex:1}main{flex:1}"

@Component({ template: `<p id="column">Column page</p>` })
export default class Page {
  constructor() {
    injectHead({ style: [{ innerHTML: STYLE }] })
  }
}
