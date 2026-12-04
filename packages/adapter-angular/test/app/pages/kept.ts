import { Component } from "@angular/core"
import { onPageActivated, onPageDeactivated } from "../../../src/index.ts"

@Component({ template: `<p>Kept page {{ name }}</p>` })
export default class Kept {
  readonly name = "kept"

  constructor() {
    onPageActivated(() => void 0)
    onPageDeactivated(() => void 0)
  }
}
