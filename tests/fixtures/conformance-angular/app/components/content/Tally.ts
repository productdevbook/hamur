import { Component, input, signal } from "@angular/core"
import "./tally.css"

@Component({ template: `<button class="tally" (click)="add()">{{ label() }} {{ count() }}</button>` })
export default class Tally {
  readonly label = input<string>()
  protected readonly count = signal(0)

  protected add(): void {
    this.count.update((count) => count + 1)
  }
}
