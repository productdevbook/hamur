import { For, createSignal, onCleanup } from 'solid-js'
import { TableOfContents } from '@hamur/ui-solid/table-of-contents'
import { play } from './_play'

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

export default function TableOfContentsHashExample() {
  const [current, setCurrent] = createSignal<string | null>('toc-hash-before')
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  const write = (value: string | null, details: { reason: string }) => {
    setCurrent(value)
    clearTimeout(timer)
    if (value === null || details.reason !== 'scroll') return
    timer = setTimeout(() => {
      history.replaceState(history.state, '', `${location.pathname}${location.search}#${value}`)
    }, 300)
  }

  return (
    <div class="toc-compact">
      <div class="toc-split">
        <TableOfContents.Root
          class="toc"
          defaultValue="toc-hash-before"
          {...play('Root', { onValueChange: write })}
        >
          <TableOfContents.List class="toc-list" {...play('List')}>
            <For each={SECTIONS}>
              {(section) => (
                <TableOfContents.Item class="toc-item" {...play('Item')}>
                  <TableOfContents.Link class="toc-link" href={`#${section.id}`} {...play('Link')}>
                    {section.title}
                  </TableOfContents.Link>
                </TableOfContents.Item>
              )}
            </For>
          </TableOfContents.List>
        </TableOfContents.Root>
        <div class="toc-box" role="region" aria-label="A recipe" tabindex="0">
          <For each={SECTIONS}>
            {(section) => (
              <section class="toc-section">
                <h3 id={section.id}>{section.title}</h3>
                <For each={section.text}>
                  {(text) => (
                    <p class="toc-text">
                      {text}
                    </p>
                  )}
                </For>
              </section>
            )}
          </For>
        </div>
      </div>
      <p class="muted">
        Current fragment: <code>#{current()}</code>
      </p>
    </div>
  )
}
