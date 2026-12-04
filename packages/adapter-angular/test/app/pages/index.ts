import { Component, signal, inject } from "@angular/core"
import { Meta, Title } from "@angular/platform-browser"

@Component({
  template: `<main>
    <h1>Home</h1>
    <button type="button" (click)="count.set(count() + 1)">Count {{ count() }}</button>
  </main>`,
  styles: `h1 { color: rgb(1, 2, 3); }`,
})
export default class Home {
  readonly count = signal(0)

  constructor() {
    inject(Title).setTitle("Angular title")
    inject(Meta).addTag({ name: "angular-meta", content: "angular" })
  }
}
