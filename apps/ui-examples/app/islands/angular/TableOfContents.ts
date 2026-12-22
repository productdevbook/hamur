import { Component } from '@angular/core'
import { Sticky } from '@hamur/ui-angular/sticky'
import {
  TableOfContentsItem,
  TableOfContentsLink,
  TableOfContentsList,
  TableOfContentsRoot,
} from '@hamur/ui-angular/table-of-contents'

const SECTIONS = [
  {
    id: 'toc-flour',
    title: 'Flour',
    text: [
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
      'Weigh it: a cup of flour changes with the way it was filled.',
    ],
    children: [
      {
        id: 'toc-protein',
        title: 'Protein',
        text: [
          'Flour with more protein builds a tighter net of gluten and takes more water.',
          'Soft wheat makes a tender loaf that spreads in the oven.',
          'Rye has little of it, so a rye dough stays sticky by nature.',
        ],
      },
      {
        id: 'toc-storing',
        title: 'Storing flour',
        text: [
          'Keep flour dry, closed and out of the sun.',
          'Whole grain flour turns sooner, because the germ holds oil.',
          'A cold cupboard is enough for a month of baking.',
        ],
      },
    ],
  },
  {
    id: 'toc-water',
    title: 'Water',
    text: [
      'Water wakes the starter and lets the gluten form.',
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
    ],
    children: [],
  },
  {
    id: 'toc-shaping',
    title: 'Shaping',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
    ],
    children: [],
  },
  {
    id: 'toc-baking',
    title: 'Baking',
    text: [
      'Bake in a hot, closed pot, then lift the lid to brown the crust.',
    ],
    children: [],
  },
]

@Component({
  selector: 'table-of-contents-example',
  imports: [TableOfContentsRoot, TableOfContentsList, TableOfContentsItem, TableOfContentsLink, Sticky],
  template: `
    <div class="toc-frame" role="region" aria-label="Sourdough handbook" tabindex="0">
      <header hamurSticky class="toc-bar">
        <strong>Sourdough handbook</strong>
      </header>
      <div class="toc-columns">
        <div hamurSticky class="toc-side" [stack]="false">
          <nav hamurTableOfContentsRoot class="toc" defaultValue="toc-flour">
            <ul hamurTableOfContentsList class="toc-list">
              @for (section of sections; track section.id) {
                <li hamurTableOfContentsItem class="toc-item">
                  <a hamurTableOfContentsLink class="toc-link" [href]="'#' + section.id">{{ section.title }}</a>
                  @if (section.children.length > 0) {
                    <ul hamurTableOfContentsList class="toc-list">
                      @for (child of section.children; track child.id) {
                        <li hamurTableOfContentsItem class="toc-item">
                          <a hamurTableOfContentsLink class="toc-link" [href]="'#' + child.id">{{ child.title }}</a>
                        </li>
                      }
                    </ul>
                  }
                </li>
              }
            </ul>
          </nav>
        </div>
        <div class="toc-content">
          @for (section of sections; track section.id) {
            <section class="toc-section">
              <h3 [id]="section.id">{{ section.title }}</h3>
              @for (text of section.text; track text) {
                <p class="toc-text">{{ text }}</p>
              }
              @for (child of section.children; track child.id) {
                <div>
                  <h4 [id]="child.id">{{ child.title }}</h4>
                  @for (text of child.text; track text) {
                    <p class="toc-text">{{ text }}</p>
                  }
                </div>
              }
            </section>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  sections = SECTIONS
}
