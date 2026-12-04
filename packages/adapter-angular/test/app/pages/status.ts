import { Component } from "@angular/core"
import { injectLinkStatus } from "../../../src/index.ts"

@Component({ selector: "hamur-status", template: `<p>Status: {{ status.pending() }}</p>` })
export default class Status {
  readonly status = injectLinkStatus()
}
