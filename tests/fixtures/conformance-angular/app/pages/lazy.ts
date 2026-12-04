import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"
import { statusText } from "../async-status.ts"

@Component({
  template: `<main>
    <p>Lazy: {{ status() }} {{ data.value()?.v ?? "none" }}</p>
  </main>`,
})
export default class Lazy {
  readonly data = injectFetch<{ v: string }>("/api/slow", { lazy: true })
  readonly status = () => statusText(this.data.status())
}
