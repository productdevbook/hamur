import { Component, signal } from "@angular/core"
import { getPost } from "#server"

@Component({
  template: `<main>
    <h1>Functions</h1>
    <button type="button" (click)="call()">Call getPost</button>
    <p>Title: {{ title() }}</p>
  </main>`,
})
export default class Functions {
  readonly title = signal("none")

  async call(): Promise<void> {
    this.title.set((await getPost("hello")).title)
  }
}
