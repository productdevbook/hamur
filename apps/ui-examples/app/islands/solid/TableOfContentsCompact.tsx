import { For, createSignal } from 'solid-js'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { TableOfContents } from '@hamur/ui-solid/table-of-contents'
import { play } from './_play'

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

export default function TableOfContentsCompactExample() {
  const [open, setOpen] = createSignal(false)
  const [current, setCurrent] = createSignal<string | null>('toc-compact-starter')
  const title = () => SECTIONS.find((section) => section.id === current())?.title
  return (
    <div class="toc-compact">
      <TableOfContents.Root
        class="toc-menu"
        defaultValue="toc-compact-starter"
        {...play('Root', { onValueChange: (value: string | null) => setCurrent(value) })}
      >
        <Collapsible.Root
          open={open()}
          {...play('Collapsible.Root', { onOpenChange: (next: boolean) => setOpen(next) })}
        >
          <Collapsible.Trigger class="button toc-trigger" {...play('Collapsible.Trigger')}>
            On this page: {title()}
          </Collapsible.Trigger>
          <Collapsible.Panel class="toc-panel" keepMounted onClick={() => setOpen(false)} {...play('Collapsible.Panel')}>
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
          </Collapsible.Panel>
        </Collapsible.Root>
      </TableOfContents.Root>
      <div class="toc-box" role="region" aria-label="One loaf" tabindex="0">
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
  )
}
