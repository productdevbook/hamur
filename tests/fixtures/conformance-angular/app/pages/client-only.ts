import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"
import { statusText } from "../async-status.ts"

@Component({
  template: `<main>
    <p>ClientOnly: {{ status(data.status()) }} {{ data.value() ?? "none" }}</p>
  </main>`,
})
export default class ClientOnly {
  readonly data = injectFetch<number>("/api/n", { server: false })
  readonly status = statusText
}
