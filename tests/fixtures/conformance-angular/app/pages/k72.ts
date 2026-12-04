import { Component } from "@angular/core"
import { Link, injectAsyncData, injectRoute } from "@hamur/adapter-angular"
import { k72Item } from "#server"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K72</h1>
    <p>Item: {{ data.value()?.id ?? "loading" }}</p>
    <a hamurLink="/k72?id=b">Item b</a>
    <a hamurLink="/k73">Go away</a>
  </main>`,
})
export default class K72 {
  readonly route = injectRoute()
  readonly data = injectAsyncData(k72Item, () => ({ id: String(this.route().query["id"] ?? "a") }))
}
