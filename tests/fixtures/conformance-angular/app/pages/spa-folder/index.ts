import { Component } from "@angular/core"

export const meta = { head: { title: "SPA folder" } }

document.documentElement.dataset.spaFolder = "loaded"

@Component({
  template: `<main>
    <h1>SPA folder</h1>
  </main>`,
})
export default class Spa {}
