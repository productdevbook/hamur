import { Component, computed, input } from "@angular/core"

export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value: unknown) =>
      typeof (value as { id?: unknown }).id === "number"
        ? { value }
        : { issues: [{ message: "id must be a number", path: ["id"] }] },
  },
}

const NAMES: Record<number, string> = { 1: "Ada" }

@Component({ template: `<p id="k70-user">K70 user: {{ name() }}</p>` })
export default class User {
  readonly id = input.required<number>()
  readonly name = computed(() => NAMES[this.id()])
}
