import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

/** The decorator is written through a constant so the compile step does not take this file for a component of the package. */
const COMPONENT = "@Component"

/** The module of a Markdown page, a component rendering `source.document.ast` with `MarkdownTree`; it is compiled with the app. */
function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const names = Object.keys(source.components)
  // Angular derives a component's id from its definition, so two Markdown pages with one template collide (NG0912); `exportAs` is part of the definition and invisible.
  const exportAs = `markdown-${Bun.hash(source.file).toString(36)}`
  const template = `<hamur-markdown [value]="value"${source.html ? ` [raw]="raw"` : ""}${names.length ? ` [components]="components"` : ""} />`
  const contents = `import { Component } from "@angular/core";
import { injectHead } from "@hamur/adapter-angular";
import { MarkdownTree } from "@hamur/adapter-angular/markdown-tree";
${imports}
const value = ${value};
const props: Record<string, unknown> = ${props};

${COMPONENT}({ imports: [MarkdownTree], template: ${JSON.stringify(template)}, exportAs: ${JSON.stringify(exportAs)} })
export default class MarkdownPage {
  protected readonly value = value as never;
  protected readonly raw = props["raw"] as never;
  protected readonly components = props["components"] as never;

  constructor() {
${head ? `    injectHead(${head});\n` : ""}  }
}
`
  return { contents, extension: ".ts" }
}

export const markdownComponent = { module }
