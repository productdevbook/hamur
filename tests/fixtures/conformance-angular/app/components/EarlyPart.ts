import { Component, signal } from "@angular/core"

@Component({
  selector: "early-part",
  template: `<button id="part" type="button" data-early="lazy-part" (click)="taps.set(taps() + 1)">part: {{ taps() }}</button>`,
})
export class EarlyPart {
  readonly taps = signal(0)
}
