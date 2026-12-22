import { Component, ElementRef, viewChild, type AfterViewChecked } from "@angular/core"
import { linkBeforeNavigateOf, linkStateOf } from "../../../../hamur/src/app/link.ts"
import type { Navigation } from "hamur/adapter"
import { Link } from "../../../src/index.ts"

export const seen: {
  state?: Record<string, unknown>
  before?: (nav: Navigation) => void
  outputs: unknown[]
  fired?: boolean
  plain?: (nav: Navigation) => void
} = {
  outputs: [],
}

@Component({
  imports: [Link],
  template: `<a hamurLink="/about" [state]="{ from: 'page' }" (beforeNavigate)="seen.outputs.push($event)" #anchor>About</a>
    <a hamurLink="/about" [state]="{ from: 'plain' }" #plain>About</a>`,
})
export default class LinkEvents implements AfterViewChecked {
  readonly seen = seen
  private readonly anchor = viewChild.required<ElementRef<HTMLAnchorElement>>("anchor")

  private readonly plain = viewChild.required<ElementRef<HTMLAnchorElement>>("plain")

  ngAfterViewChecked(): void {
    const element = this.anchor().nativeElement
    seen.state = linkStateOf(element)
    seen.before = linkBeforeNavigateOf(element)
    seen.plain = linkBeforeNavigateOf(this.plain().nativeElement)
    if (seen.before && !seen.fired) {
      seen.fired = true
      seen.before({ cancel() {} } as never)
    }
  }
}
