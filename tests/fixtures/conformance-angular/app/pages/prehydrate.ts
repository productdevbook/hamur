import { Component } from "@angular/core"
import { injectHead, onPrehydrate } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Prehydrate</h1>
    <section [attr.data-hamur-p]="id">
      <p>prehydrate-target</p>
    </section>
  </main>`,
})
export default class Prehydrate {
  readonly id = onPrehydrate((el) => {
    document.documentElement.dataset.c612 = el.tagName.toLowerCase()
  })

  constructor() {
    injectHead({
      htmlAttrs: { class: "c612-light" },
      hydrationSafe: ["class"],
      script: [
        {
          innerHTML: () => {
            document.documentElement.className = "c612-dark"
            document.documentElement.dataset.c612Head = "set"
          },
        },
      ],
    })
  }
}
