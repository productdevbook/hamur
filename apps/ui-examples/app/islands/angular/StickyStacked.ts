import { Component } from '@angular/core'
import { Sticky } from '@hamur/ui-angular/sticky'

@Component({
  selector: 'sticky-stacked-example',
  imports: [Sticky],
  template: `
    <div
      class="sticky-frame"
      role="region"
      aria-label="Stacked banner and header example"
      tabindex="0"
    >
      <div hamurSticky class="sticky-bar sticky-banner">Closed on Monday for the holiday.</div>
      <header hamurSticky class="sticky-bar">
        <strong>Bakery</strong>
        <nav class="sticky-nav" aria-label="Example shop">
          <a href="#sticky-stacked-bread">Bread</a>
          <a href="#sticky-stacked-buns">Buns</a>
        </nav>
      </header>
      <section class="sticky-section" aria-labelledby="sticky-stacked-bread">
        <h3 id="sticky-stacked-bread">Bread</h3>
        <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p class="sticky-text">Buns are best the day they are made.</p>
        <p class="sticky-text">Flour comes from a mill two towns away.</p>
      </section>
      <section class="sticky-section" aria-labelledby="sticky-stacked-buns">
        <h3 id="sticky-stacked-buns">Buns</h3>
        <p class="sticky-text">Buns are best the day they are made.</p>
        <p class="sticky-text">Flour comes from a mill two towns away.</p>
        <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
        <p class="sticky-text">The oven is warmest just after the first batch.</p>
      </section>
    </div>
  `,
})
export default class Example {}
