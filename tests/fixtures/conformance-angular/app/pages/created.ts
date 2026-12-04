import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Created</h1>
    <p>Created: {{ data.value()?.xk ?? "loading" }} pending={{ data.isLoading() }}</p>
  </main>`,
})
export default class Created {
  readonly data = injectFetch<{ xk: string | null }>("/xk", { baseURL: "/api", headers: { "x-k": "1" } })
}
