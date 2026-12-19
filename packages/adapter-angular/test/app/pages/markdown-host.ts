import { Component, input, type Type } from "@angular/core"
import { MarkdownTree, type MarkdownTreeProps } from "../../../src/markdown-tree.ts"

@Component({
  imports: [MarkdownTree],
  template: `<main><hamur-markdown [value]="value()" [components]="components()" [raw]="raw()" /></main>`,
})
export default class MarkdownHost {
  readonly value = input.required<MarkdownTreeProps["value"]>()
  readonly components = input<Record<string, Type<unknown>>>()
  readonly raw = input<MarkdownTreeProps["raw"]>()
}
