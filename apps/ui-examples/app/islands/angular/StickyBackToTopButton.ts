import { Component } from '@angular/core'
import { Sticky } from '@hamur/ui-angular/sticky'

@Component({
  selector: 'sticky-back-to-top-button-example',
  imports: [Sticky],
  template: `
    <div
      #frame
      class="sticky-frame"
      role="region"
      aria-label="Back to top button example"
      tabindex="0"
    >
      <div class="sticky-page">
        <div #start class="sticky-sentinel" aria-hidden="true"></div>
        <div class="sticky-section">
          <h3 #title tabindex="-1">Baking journal</h3>
          <a href="#sticky-top-button-end">Jump to the end</a>
          <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
          <p class="sticky-text">Buns are best the day they are made.</p>
          <p class="sticky-text">Flour comes from a mill two towns away.</p>
          <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
          <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
          <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
          <p class="sticky-text">The oven is warmest just after the first batch.</p>
          <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
          <p class="sticky-text" id="sticky-top-button-end">That is all for this week.</p>
        </div>
        <button
          hamurSticky
          class="sticky-top"
          type="button"
          side="bottom"
          [stack]="false"
          [revealTarget]="start"
          (click)="toTop(frame, title)"
        >
          Back to top
        </button>
      </div>
    </div>
  `,
})
export default class Example {
  toTop(frame: HTMLElement, title: HTMLElement) {
    title.focus({ preventScroll: true })
    frame.scrollTo({ top: 0 })
  }
}
