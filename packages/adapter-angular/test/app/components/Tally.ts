import { Component, PendingTasks, inject, input, signal, type OnInit } from "@angular/core"

@Component({
  template: `<button type="button" (click)="count.set(count() + 1)">{{ label() }} {{ count() }}</button>`,
})
export default class Tally implements OnInit {
  readonly label = input.required<string>()
  /** Milliseconds the server render waits before it is done. */
  readonly delay = input(0)
  readonly count = signal(0)
  private readonly tasks = inject(PendingTasks)

  ngOnInit(): void {
    if (this.delay() > 0) setTimeout(this.tasks.add(), this.delay())
  }
}
