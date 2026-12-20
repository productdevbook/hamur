import { Component } from "@angular/core"

export const meta = { head: { title: "SPA rule" } }

document.documentElement.dataset.spaRule = "loaded"

@Component({
  template: `<main>
    <h1>SPA rule</h1>
  </main>`,
})
export default class Spa {}
