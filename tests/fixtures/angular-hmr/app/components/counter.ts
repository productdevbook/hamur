import { Component, signal } from "@angular/core"

@Component({
  selector: "app-counter",
  templateUrl: "./counter.html",
  styleUrl: "./counter.css",
})
export class Counter {
  readonly count = signal(0)

  increment(): void {
    this.count.update((n) => n + 1)
  }
}
