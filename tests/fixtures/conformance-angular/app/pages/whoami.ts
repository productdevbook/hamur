import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Cookie: {{ data.value()?.cookie ?? "none" }}</h1>
  </main>`,
})
export default class Whoami {
  readonly data = injectFetch<{ cookie: string | null }>("/api/whoami")
}
