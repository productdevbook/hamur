import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>{{ data.value()?.text }}</h1>
  </main>`,
})
export default class AwaitPage {
  readonly data = injectFetch<{ text: string }>("/api/await")
}
