import { Component } from '@angular/core'
import { Sticky } from '@hamur/ui-angular/sticky'

@Component({
  selector: 'sticky-sidebar-example',
  imports: [Sticky],
  template: `
    <div class="sticky-frame" role="region" aria-label="Side column example" tabindex="0">
      <header hamurSticky class="sticky-bar">
        <strong>Handbook</strong>
      </header>
      <div class="sticky-columns">
        <aside hamurSticky class="sticky-side" aria-label="Chapters" [stack]="false">
          <a href="#sticky-side-text">Flour</a>
          <a href="#sticky-side-text">Water</a>
          <a href="#sticky-side-text">Salt</a>
          <a href="#sticky-side-text">Starter</a>
          <a href="#sticky-side-text">Mixing</a>
          <a href="#sticky-side-text">Folding</a>
          <a href="#sticky-side-text">Shaping</a>
          <a href="#sticky-side-text">Proofing</a>
          <a href="#sticky-side-text">Scoring</a>
          <a href="#sticky-side-text">Baking</a>
          <a href="#sticky-side-text">Cooling</a>
          <a href="#sticky-side-text">Storing</a>
        </aside>
        <div class="sticky-section" id="sticky-side-text">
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
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
