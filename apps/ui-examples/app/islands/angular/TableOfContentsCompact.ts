import { Component, computed, signal } from '@angular/core'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'
import {
  TableOfContentsItem,
  TableOfContentsLink,
  TableOfContentsList,
  TableOfContentsRoot,
} from '@hamur/ui-angular/table-of-contents'

const SECTIONS = [
  {
    id: 'toc-compact-starter',
    title: 'Starter',
    text: [
      'Water wakes the starter and lets the gluten form.',
      'Feed it the night before and use it at its highest.',
      'It should smell sour and a little sweet, never sharp.',
    ],
  },
  {
    id: 'toc-compact-dough',
    title: 'Dough',
    text: [
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
    ],
  },
  {
    id: 'toc-compact-loaf',
    title: 'Loaf',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
    ],
  },
  {
    id: 'toc-compact-oven',
    title: 'Oven',
    text: [
      'Heat the pot for half an hour.',
      'Bake with the lid on, then off, until the crust is deep brown.',
      'Listen: a done loaf sounds hollow.',
    ],
  },
]

@Component({
  selector: 'table-of-contents-compact-example',
  imports: [TableOfContentsRoot, TableOfContentsList, TableOfContentsItem, TableOfContentsLink, CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
  template: `
    <div class="toc-compact">
      <nav
        hamurTableOfContentsRoot
        class="toc-menu"
        defaultValue="toc-compact-starter"
        (valueChange)="current.set($event.value)"
      >
        <div hamurCollapsibleRoot [open]="open()" (openChange)="open.set($event.open)">
          <button hamurCollapsibleTrigger class="button toc-trigger">On this page: {{ title() }}</button>
          <div hamurCollapsiblePanel class="toc-panel" [keepMounted]="true" (click)="open.set(false)">
            <ul hamurTableOfContentsList class="toc-list">
              @for (section of sections; track section.id) {
                <li hamurTableOfContentsItem class="toc-item">
                  <a hamurTableOfContentsLink class="toc-link" [href]="'#' + section.id">{{ section.title }}</a>
                </li>
              }
            </ul>
          </div>
        </div>
      </nav>
      <div class="toc-box" role="region" aria-label="One loaf" tabindex="0">
        @for (section of sections; track section.id) {
          <section class="toc-section">
            <h3 [id]="section.id">{{ section.title }}</h3>
            @for (text of section.text; track text) {
              <p class="toc-text">{{ text }}</p>
            }
          </section>
        }
      </div>
    </div>
  `,
})
export default class Example {
  sections = SECTIONS
  open = signal(false)
  current = signal<string | null>('toc-compact-starter')
  title = computed(() => SECTIONS.find((section) => section.id === this.current())?.title)
}
