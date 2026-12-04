import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>OK: {{ data.value()?.ok ?? "loading" }}</h1>
  </main>`,
})
export default class CookieSsr {
  readonly data = injectFetch<{ ok: boolean }>("/api/k37")
}
