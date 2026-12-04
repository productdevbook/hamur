import { Component } from "@angular/core"
import { injectFetch, injectState } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <p>Fetch: {{ data.value() ?? "none" }}</p>
    <p>State: {{ k48() }}</p>
  </main>`,
})
export default class StaticFetch {
  readonly data = injectFetch<number>("/api/n")
  readonly k48 = injectState("k48", () => (import.meta.server ? "from-build" : "from-client"))
}
