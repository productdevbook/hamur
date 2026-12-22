import { Component, signal } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'
import { Header } from '@hamur/ui-angular/header'

@Component({
  selector: 'header-phone-example',
  imports: [Header, Drawer],
  template: `
    <div
      class="header-frame header-frame-phone"
      role="region"
      aria-label="Phone header example"
      tabindex="0"
    >
      <header hamurHeader class="header-root">
        <div hamurHeaderRow class="header-row header-bar">
          <ng-container
            hamurDrawerRoot
            swipeDirection="left"
            [open]="open()"
            (openChange)="open.set($event.open)"
          >
            <button hamurDrawerTrigger class="header-button header-narrow">Menu</button>
            <ng-template hamurDrawerPortal>
              <div hamurDrawerBackdrop class="header-backdrop"></div>
              <div hamurDrawerViewport class="header-drawer-viewport">
                <div hamurDrawerPopup class="header-drawer">
                  <div hamurDrawerContent>
                    <h2 hamurDrawerTitle class="header-drawer-title">Menu</h2>
                    <nav class="header-drawer-nav" aria-label="Departments">
                      <a href="#header-phone-1" (click)="open.set(false)">Bread</a>
                      <a href="#header-phone-2" (click)="open.set(false)">Pastry</a>
                      <a href="#header-phone-3" (click)="open.set(false)">Cakes</a>
                      <a href="#header-phone-4" (click)="open.set(false)">Coffee</a>
                    </nav>
                    <button hamurDrawerClose class="header-button">Close</button>
                  </div>
                </div>
              </div>
            </ng-template>
          </ng-container>
          <strong>Bakery</strong>
          <nav class="header-nav header-wide" aria-label="Departments">
            <a href="#header-phone-1">Bread</a>
            <a href="#header-phone-2">Pastry</a>
            <a href="#header-phone-3">Cakes</a>
            <a href="#header-phone-4">Coffee</a>
          </nav>
          <a class="header-end" href="#header-phone-1">Basket (2)</a>
        </div>
        <div hamurHeaderRow class="header-row header-bar" scrollPolicy="hide">
          <div class="header-search" role="search">
            <input
              type="search"
              class="header-input"
              aria-label="Search the shop"
              placeholder="Search the shop"
            />
          </div>
        </div>
      </header>
      <section class="header-section" aria-labelledby="header-phone-1">
        <h3 id="header-phone-1">Bread</h3>
        <p class="header-text">Orders leave the bakery every morning before seven.</p>
        <p class="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="header-text">The rye keeps for a week in a paper bag.</p>
        <p class="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section class="header-section" aria-labelledby="header-phone-2">
        <h3 id="header-phone-2">Pastry</h3>
        <p class="header-text">Buns are best the day they are made.</p>
        <p class="header-text">Flour comes from a mill two towns away.</p>
        <p class="header-text">Seeds are roasted before they go into the crumb.</p>
        <p class="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
      <section class="header-section" aria-labelledby="header-phone-3">
        <h3 id="header-phone-3">Cakes</h3>
        <p class="header-text">Orders leave the bakery every morning before seven.</p>
        <p class="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="header-text">The rye keeps for a week in a paper bag.</p>
        <p class="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section class="header-section" aria-labelledby="header-phone-4">
        <h3 id="header-phone-4">Coffee</h3>
        <p class="header-text">Buns are best the day they are made.</p>
        <p class="header-text">Flour comes from a mill two towns away.</p>
        <p class="header-text">Seeds are roasted before they go into the crumb.</p>
        <p class="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
    </div>
  `,
})
export default class Example {
  readonly open = signal(false)
}
