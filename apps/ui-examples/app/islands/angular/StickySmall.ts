import { Component } from '@angular/core'
import { Sticky } from '@hamur/ui-angular/sticky'

@Component({
  selector: 'sticky-small-example',
  imports: [Sticky],
  template: `
    <div
      class="sticky-frame sticky-frame-small"
      role="region"
      aria-label="Small height example"
      tabindex="0"
    >
      <header hamurSticky class="sticky-bar sticky-short">
        <strong>Bakery</strong>
      </header>
      <div hamurSticky class="sticky-notice">
        We close early this week. Orders placed after noon are baked the next morning, and the counter opens at eight on Saturday. Ring the bell at the side door for pickups.
      </div>
      <div class="sticky-section">
        <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p class="sticky-text">Buns are best the day they are made.</p>
        <p class="sticky-text">Flour comes from a mill two towns away.</p>
        <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
      </div>
    </div>
  `,
})
export default class Example {}
