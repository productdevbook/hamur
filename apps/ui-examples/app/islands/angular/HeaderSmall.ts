import { Component } from '@angular/core'
import { Header } from '@hamur/ui-angular/header'

@Component({
  selector: 'header-small-example',
  imports: [Header],
  template: `
    <div
      class="header-frame header-frame-small"
      role="region"
      aria-label="Short view header example"
      tabindex="0"
    >
      <header hamurHeader class="header-root header-short">
        <div hamurHeaderRow class="header-row header-utility" scrollPolicy="static">
          <span>We close early this week</span>
          <a href="#header-small-1">Hours</a>
        </div>
        <div hamurHeaderRow class="header-row header-bar" scrollPolicy="hide">
          <strong>Bakery</strong>
          <a href="#header-small-1">Basket (2)</a>
        </div>
      </header>
      <section class="header-section" aria-labelledby="header-small-1">
        <h3 id="header-small-1">This week</h3>
        <p class="header-text">Orders leave the bakery every morning before seven.</p>
        <p class="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="header-text">The rye keeps for a week in a paper bag.</p>
        <p class="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section class="header-section" aria-labelledby="header-small-2">
        <h3 id="header-small-2">Next week</h3>
        <p class="header-text">Buns are best the day they are made.</p>
        <p class="header-text">Flour comes from a mill two towns away.</p>
        <p class="header-text">Seeds are roasted before they go into the crumb.</p>
        <p class="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
    </div>
  `,
})
export default class Example {}
