import { Component } from "@angular/core"
import { injectFormStatus } from "@hamur/adapter-angular"

@Component({ selector: "fn-pending", template: `<p>Function form pending: {{ status().pending }}</p>` })
export default class FnPending {
  readonly status = injectFormStatus()
}
