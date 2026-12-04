import { Component } from "@angular/core"

@Component({
  template: `<main>
    <h1>Script free</h1>
    @defer (hydrate on viewport) {
      <p>deferred main content</p>
    } @placeholder {
      <p>deferred placeholder</p>
    }
  </main>`,
})
export default class ScriptFree {}
