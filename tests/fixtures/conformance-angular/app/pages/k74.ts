import { Component } from "@angular/core"
import { injectAsyncData } from "@hamur/adapter-angular"
import { k74Greet } from "#server"

@Component({
  template: `<main>
    <h1>K74</h1>
    <p>Greeting: {{ greeting.value()?.greeting ?? "loading" }}</p>
  </main>`,
})
export default class K74 {
  readonly greeting = injectAsyncData(k74Greet, { name: "k74" })
}
