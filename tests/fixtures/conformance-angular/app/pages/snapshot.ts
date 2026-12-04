import { Component, ElementRef, viewChild } from "@angular/core"
import { Link, injectSnapshot } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<section>
    <h1>Snapshot</h1>
    <textarea #note name="snapshot-note"></textarea>
    <p><a hamurLink="/about">Leave snapshot</a></p>
  </section>`,
})
export default class Snapshot {
  private readonly note = viewChild<ElementRef<HTMLTextAreaElement>>("note")

  constructor() {
    injectSnapshot("note", {
      capture: () => this.note()?.nativeElement.value ?? "",
      restore: (value: string) => {
        const note = this.note()?.nativeElement
        if (note) note.value = value
      },
    })
  }
}
