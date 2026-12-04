import { Component } from "@angular/core"
import { Link, injectBlocker } from "@hamur/adapter-angular"

const dirty = () => (globalThis.document?.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""

@Component({
  imports: [Link],
  template: `<main>
    <h1>K60 dirty</h1>
    <form>
      <textarea name="k60-note"></textarea>
    </form>
    <p><a hamurLink="/about">K60 dirty leave</a></p>
    @if (blocker().state === "blocked") {
      <div role="dialog">
        <p>Unsaved changes. Leave for {{ blocker().location?.path }}?</p>
        <button type="button" (click)="blocker().reset()">Stay</button>
        <button type="button" (click)="blocker().proceed()">Leave</button>
      </div>
    }
  </main>`,
})
export default class K60Dirty {
  readonly blocker = injectBlocker(dirty)
}
