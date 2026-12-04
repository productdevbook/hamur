import { Component } from "@angular/core"
import { injectAnnouncer } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K65 announce</h1>
    <button type="button" (click)="announcer.assertive('Saved')">K65 save</button>
  </main>`,
})
export default class K65Announce {
  readonly announcer = injectAnnouncer()
}
