import { Component } from "@angular/core"
import { injectNavigation } from "@hamur/adapter-angular"

@Component({ template: `<p>Loading {{ navigation().to ?? "" }}</p>` })
export default class SlowPending {
  readonly navigation = injectNavigation()
}
