import { Component } from "@angular/core"
import { Link, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Handbook</h1>
    <p>Language: {{ route().params["lang"] ?? "none" }}</p>
    <a [hamurLink]="plain">Handbook plain</a>
    <a [hamurLink]="turkish">Handbook tr</a>
  </main>`,
})
export default class Handbook {
  readonly route = injectRoute()
  readonly plain = { name: "lang-handbook" } as const
  readonly turkish = { name: "lang-handbook", params: { lang: "tr" } } as const
}
