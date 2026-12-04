import { Component } from "@angular/core"
import { Link, injectAsyncData } from "@hamur/adapter-angular"
import { $fetch } from "hamur/app"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Calls cached</h1>
    <p>Calls: {{ data.value()?.calls ?? "loading" }}</p>
    <a hamurLink="/about">About</a>
  </main>`,
})
export default class CallsCached {
  readonly data = injectAsyncData<{ calls: number }>("cached-count", () => $fetch<{ calls: number }>("/api/count"), {
    getCachedData: (key, app) => app.asyncData.get<{ calls: number }>(key)?.data,
  })
}
