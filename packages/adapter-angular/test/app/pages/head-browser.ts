import { Component, PLATFORM_ID, type AfterViewChecked } from "@angular/core"
import { injectHead, injectServerHead } from "../../../src/index.ts"

export const probe: { during?: unknown; read?: () => unknown } = {}

@Component({
  template: `<p>Head in the browser</p>`,
  providers: [{ provide: PLATFORM_ID, useValue: "browser" }],
})
export default class HeadBrowser implements AfterViewChecked {
  constructor() {
    injectHead({ title: "Browser" })
    injectServerHead({ meta: [{ name: "server" }] })
  }

  ngAfterViewChecked(): void {
    probe.during ??= probe.read?.()
  }
}
