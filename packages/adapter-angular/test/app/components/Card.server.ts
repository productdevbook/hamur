import { Component, input } from "@angular/core"
import { injectId } from "../../../src/index.ts"

@Component({ selector: "card-view", template: `<h2 [attr.id]="id">Card {{ title() }}</h2>` })
export default class Card {
  readonly title = input.required<string>()
  readonly id = injectId()
}
