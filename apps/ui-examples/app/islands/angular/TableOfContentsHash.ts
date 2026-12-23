import { Component, type OnDestroy, signal } from '@angular/core'
import {
  TableOfContentsItem,
  TableOfContentsLink,
  TableOfContentsList,
  TableOfContentsRoot,
} from '@hamur/ui-angular/table-of-contents'

const SECTIONS = [
  {
    id: 'toc-hash-before',
    title: 'Before you start',
    text: [
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
      'Weigh it: a cup of flour changes with the way it was filled.',
    ],
  },
  {
    id: 'toc-hash-method',
    title: 'Method',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
      'Water wakes the starter and lets the gluten form.',
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
    ],
  },
  {
    id: 'toc-hash-troubles',
    title: 'Troubles',
    text: [
      'Flour with more protein builds a tighter net of gluten and takes more water.',
      'Soft wheat makes a tender loaf that spreads in the oven.',
      'Rye has little of it, so a rye dough stays sticky by nature.',
    ],
  },
  {
    id: 'toc-hash-keeping',
    title: 'Keeping',
    text: [
      'Keep flour dry, closed and out of the sun.',
      'Whole grain flour turns sooner, because the germ holds oil.',
      'A cold cupboard is enough for a month of baking.',
    ],
  },
]

@Component({
  selector: 'table-of-contents-hash-example',
  imports: [TableOfContentsRoot, TableOfContentsList, TableOfContentsItem, TableOfContentsLink],
  template: `
    <div class="toc-compact">
      <div class="toc-split">
        <nav
          hamurTableOfContentsRoot
          class="toc"
          defaultValue="toc-hash-before"
          (valueChange)="write($event.value, $event.details.reason)"
        >
          <ul hamurTableOfContentsList class="toc-list">
            @for (section of sections; track section.id) {
              <li hamurTableOfContentsItem class="toc-item">
                <a hamurTableOfContentsLink class="toc-link" [href]="'#' + section.id">{{ section.title }}</a>
              </li>
            }
          </ul>
        </nav>
        <div class="toc-box" role="region" aria-label="A recipe" tabindex="0">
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
      <p class="muted">
        Current fragment: <code>#{{ current() }}</code>
      </p>
    </div>
  `,
})
export default class Example implements OnDestroy {
  sections = SECTIONS
  current = signal<string | null>('toc-hash-before')
  private timer: ReturnType<typeof setTimeout> | undefined

  write(value: string | null, reason: string) {
    this.current.set(value)
    clearTimeout(this.timer)
    if (value === null || reason !== 'scroll') return
    this.timer = setTimeout(() => {
      history.replaceState(history.state, '', `${location.pathname}${location.search}#${value}`)
    }, 300)
  }

  ngOnDestroy() {
    clearTimeout(this.timer)
  }
}
