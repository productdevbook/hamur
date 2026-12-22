import { Component } from '@angular/core'
import { Header } from '@hamur/ui-angular/header'

@Component({
  selector: 'header-code-example',
  imports: [Header],
  template: `
    <div class="header-frame" role="region" aria-label="Code host header example" tabindex="0">
      <header hamurHeader class="header-root">
        <div hamurHeaderRow class="header-row header-bar" scrollPolicy="hide">
          <strong>bakery / recipes</strong>
          <div class="header-search" role="search">
            <input
              type="search"
              class="header-input"
              aria-label="Search this repository"
              placeholder="Search this repository"
            />
          </div>
          <a href="#header-code-1">Notifications</a>
        </div>
        <div hamurHeaderRow class="header-row header-bar">
          <nav class="header-nav" aria-label="Repository">
            <a href="#header-code-1" aria-current="page">Code</a>
            <a href="#header-code-2">Issues</a>
            <a href="#header-code-3">Reviews</a>
            <a href="#header-code-4">Releases</a>
          </nav>
        </div>
      </header>
      <section class="header-section" aria-labelledby="header-code-1">
        <h3 id="header-code-1">Code</h3>
        <p class="header-text">Heat the oven before the dough is shaped.</p>
        <p class="header-text">The clock starts once the door is shut.</p>
        <p class="header-text">A failed bake keeps its log for ten days.</p>
        <p class="header-text">Every change to a recipe needs one review.</p>
      </section>
      <section class="header-section" aria-labelledby="header-code-2">
        <h3 id="header-code-2">Issues</h3>
        <p class="header-text">The main branch is baked each night.</p>
        <p class="header-text">Tags mark the recipes the shop sells.</p>
        <p class="header-text">An issue can point at a line of a recipe.</p>
        <p class="header-text">Releases are printed and pinned to the wall.</p>
      </section>
      <section class="header-section" aria-labelledby="header-code-3">
        <h3 id="header-code-3">Reviews</h3>
        <p class="header-text">Heat the oven before the dough is shaped.</p>
        <p class="header-text">The clock starts once the door is shut.</p>
        <p class="header-text">A failed bake keeps its log for ten days.</p>
        <p class="header-text">Every change to a recipe needs one review.</p>
      </section>
      <section class="header-section" aria-labelledby="header-code-4">
        <h3 id="header-code-4">Releases</h3>
        <p class="header-text">The main branch is baked each night.</p>
        <p class="header-text">Tags mark the recipes the shop sells.</p>
        <p class="header-text">An issue can point at a line of a recipe.</p>
        <p class="header-text">Releases are printed and pinned to the wall.</p>
      </section>
    </div>
  `,
})
export default class Example {}
