import { Component, signal, type AfterViewChecked } from "@angular/core"
import { injectHead, injectHeadSafe, injectSeoMeta, injectServerHead, injectServerSeoMeta } from "../../../src/index.ts"

export const title = signal("first")

@Component({ template: `<p>Head</p>` })
export default class Head implements AfterViewChecked {
  private changed = false

  constructor() {
    injectHead(() => ({ title: title(), meta: [{ name: "page", content: title() }] }))
    injectSeoMeta({ description: "seo" })
    injectHeadSafe({ meta: [{ name: "safe", content: "ok" }] })
    injectServerHead({ meta: [{ name: "server" }] })
    injectServerSeoMeta(() => ({ ogTitle: `og ${title()}` }))
  }

  ngAfterViewChecked(): void {
    if (this.changed) return
    this.changed = true
    title.set("second")
  }
}
