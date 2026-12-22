import { Component } from '@angular/core'
import { Header } from '@hamur/ui-angular/header'

@Component({
  selector: 'header-example',
  imports: [Header],
  template: `
    <div class="header-frame" role="region" aria-label="Shop header example" tabindex="0">
      <header hamurHeader class="header-root">
        <div hamurHeaderRow class="header-row header-utility" scrollPolicy="static">
          <span>Free delivery on orders over 30</span>
          <a href="#header-shop-1">Help</a>
        </div>
        <div hamurHeaderRow class="header-row header-bar">
          <strong>Bakery</strong>
          <div class="header-search" role="search">
            <input
              type="search"
              class="header-input"
              aria-label="Search the shop"
              placeholder="Search the shop"
            />
          </div>
          <a href="#header-shop-1">Account</a>
          <a href="#header-shop-1">Basket (2)</a>
        </div>
        <div hamurHeaderRow class="header-row header-bar" scrollPolicy="hide">
          <nav class="header-nav" aria-label="Departments">
            <a href="#header-shop-1">Bread</a>
            <a href="#header-shop-2">Pastry</a>
            <a href="#header-shop-3">Cakes</a>
            <a href="#header-shop-4">Coffee</a>
          </nav>
        </div>
      </header>
      <section class="header-section" aria-labelledby="header-shop-1">
        <h3 id="header-shop-1">Bread</h3>
        <p class="header-text">Orders leave the bakery every morning before seven.</p>
        <p class="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="header-text">The rye keeps for a week in a paper bag.</p>
        <p class="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section class="header-section" aria-labelledby="header-shop-2">
        <h3 id="header-shop-2">Pastry</h3>
        <p class="header-text">Buns are best the day they are made.</p>
        <p class="header-text">Flour comes from a mill two towns away.</p>
        <p class="header-text">Seeds are roasted before they go into the crumb.</p>
        <p class="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
      <section class="header-section" aria-labelledby="header-shop-3">
        <h3 id="header-shop-3">Cakes</h3>
        <p class="header-text">Orders leave the bakery every morning before seven.</p>
        <p class="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="header-text">The rye keeps for a week in a paper bag.</p>
        <p class="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section class="header-section" aria-labelledby="header-shop-4">
        <h3 id="header-shop-4">Coffee</h3>
        <p class="header-text">Buns are best the day they are made.</p>
        <p class="header-text">Flour comes from a mill two towns away.</p>
        <p class="header-text">Seeds are roasted before they go into the crumb.</p>
        <p class="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
    </div>
  `,
})
export default class Example {}
