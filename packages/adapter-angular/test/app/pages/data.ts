import { Component, PendingTasks, inject, signal } from "@angular/core"

@Component({ template: `<p>Data: {{ value() }}</p>` })
export default class Data {
  readonly value = signal("loading")

  constructor() {
    inject(PendingTasks).run(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
      this.value.set("loaded")
    })
  }
}
