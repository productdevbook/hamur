import { Component } from "@angular/core"
import { injectOutletContext, injectRoute } from "../../../src/index.ts"

@Component({ template: `<p>Slot: {{ context() }} at {{ route().path }}</p>` })
export default class SlotContent {
  readonly context = injectOutletContext<string>()
  readonly route = injectRoute()
}
