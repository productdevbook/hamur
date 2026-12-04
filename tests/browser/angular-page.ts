/** The source of a standalone Angular page component: its import lines, the components its template uses, the template and the class body. */
export function angularPage(options: {
  imports?: string[]
  uses?: string[]
  template: string
  body?: string[]
  name?: string
  selector?: string
}): string {
  const { imports = [], uses = [], template, body = [], name = "Page", selector } = options
  return [
    `import { Component } from "@angular/core";`,
    ...imports,
    ``,
    `@Component({`,
    ...(selector ? [`  selector: ${JSON.stringify(selector)},`] : []),
    ...(uses.length ? [`  imports: [${uses.join(", ")}],`] : []),
    `  template: ${JSON.stringify(template)},`,
    `})`,
    `export default class ${name} {`,
    ...body.map((line) => `  ${line}`),
    `}`,
    ``,
  ].join("\n")
}
