import { Component, input } from "@angular/core"

@Component({
  selector: "pre",
  template: `<ng-content />`,
  host: {
    "[attr.data-language]": "language()",
    "[attr.data-filename]": "filename()",
    "[attr.data-highlights]": "highlights()?.join(',')",
    "[attr.data-code]": "code()",
  },
})
export default class ProsePre {
  readonly language = input<string>()
  readonly filename = input<string>()
  readonly highlights = input<number[]>()
  readonly code = input<string>()
}
