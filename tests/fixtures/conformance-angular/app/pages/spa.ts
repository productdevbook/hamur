import { Component } from "@angular/core"

export const meta = { ssr: false, head: { title: "SPA" } }

document.documentElement.dataset.spa = "loaded"

@Component({
  template: `<main>
    <h1>SPA</h1>
  </main>`,
})
export default class Spa {}
