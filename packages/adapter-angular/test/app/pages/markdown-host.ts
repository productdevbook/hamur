import { Component, input, type Type } from "@angular/core"
import { MarkdownRenderer, type MarkdownRendererProps } from "../../../src/index.ts"

@Component({
  imports: [MarkdownRenderer],
  template: `<main><hamur-markdown [value]="value()" [components]="components()" [raw]="raw()" /></main>`,
})
export default class MarkdownHost {
  readonly value = input.required<MarkdownRendererProps["value"]>()
  readonly components = input<Record<string, Type<unknown>>>()
  readonly raw = input<MarkdownRendererProps["raw"]>()
}
