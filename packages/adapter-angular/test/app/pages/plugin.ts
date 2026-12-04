import { Component, inject } from "@angular/core"
import { PLUGIN_VALUE } from "../token.ts"

@Component({ template: `<p>Plugin: {{ value }}</p>` })
export default class Plugin {
  readonly value = inject(PLUGIN_VALUE)
}
