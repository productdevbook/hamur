import { Component } from "@angular/core"
import { injectLazyFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <p>Lazy fetch: {{ status() }} pending={{ data.isLoading() }} {{ data.value()?.v ?? "none" }}</p>
  </main>`,
})
export default class LazyFetch {
  readonly data = injectLazyFetch<{ v: string }>("/api/slow")

  status(): string {
    const status = this.data.status()
    return status === "resolved" ? "success" : status === "loading" || status === "reloading" ? "pending" : status
  }
}
