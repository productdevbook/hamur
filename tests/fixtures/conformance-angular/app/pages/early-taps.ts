import { Component, computed, signal } from "@angular/core"

@Component({
  template: `<main>
    <h1>Early taps</h1>
    <button id="count" type="button" (click)="count.set(count() + 1)"><span id="count-label">Count</span></button>
    <button id="press" type="button" (pointerdown)="presses.set(presses() + 1)">Press</button>
    <label id="check-label"
      ><input id="check" type="checkbox" [checked]="checked()" (change)="toggle($event)" />Agree</label
    >
    <input id="text" aria-label="Text" [value]="text()" (input)="text.set(value($event))" />
    <button id="add" type="button" (click)="added.set(text() || 'nothing')">Add</button>
    <select id="pick" aria-label="Pick" (change)="pick.set(value($event))">
      <option value="a" [selected]="pick() === 'a'">a</option>
      <option value="b" [selected]="pick() === 'b'">b</option>
    </select>
    <form id="send" (submit)="send($event)">
      <input id="q" name="q" aria-label="Query" />
      <button id="send-button">Send</button>
    </form>
    <form id="native" action="/about"><button id="native-button">Go</button></form>
    <details id="details">
      <summary id="summary">More</summary>
      <p>Details</p>
    </details>
    <a id="link" href="/about">About</a>
    <p id="out">{{ out() }}</p>
  </main>`,
})
export default class EarlyTaps {
  readonly count = signal(0)
  readonly presses = signal(0)
  readonly checked = signal(false)
  readonly changes = signal(0)
  readonly text = signal("")
  readonly added = signal("-")
  readonly pick = signal("a")
  readonly sent = signal("-")
  readonly sends = signal(0)
  readonly out = computed(
    () =>
      `count: ${this.count()}, presses: ${this.presses()}, checked: ${this.checked()}/${this.changes()}, text: ${this.text()}, added: ${this.added()}, pick: ${this.pick()}, sent: ${this.sent()}/${this.sends()}`,
  )

  value(event: Event): string {
    return (event.target as HTMLInputElement).value
  }

  toggle(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked)
    this.changes.set(this.changes() + 1)
  }

  send(event: Event): void {
    event.preventDefault()
    this.sent.set(String(new FormData(event.target as HTMLFormElement).get("q")))
    this.sends.set(this.sends() + 1)
  }
}
