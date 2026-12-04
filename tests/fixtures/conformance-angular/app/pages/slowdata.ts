import { Component } from "@angular/core"
import { Link, injectFetch, injectNavigation } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Slow</h1>
    <p>Slow: {{ data.value()?.v ?? "loading" }}</p>
    <p>Navigation: {{ navigation().state }}</p>
    <a hamurLink="/about">About</a>
    <div style="height: 1500px"></div>
    <div id="s2">S2</div>
    <div style="height: 3000px"></div>
  </main>`,
})
export default class Slowdata {
  readonly data = injectFetch<{ v: string }>("/api/slowdata")
  readonly navigation = injectNavigation()
}
