import { Component } from "@angular/core"

@Component({ template: `<h1>{{ text() }}</h1>` })
export default class TemplateThrow {
  text(): string {
    throw new Error("template threw")
  }
}
