import { useEffect, useRef, useState } from 'react'
import { TableOfContents } from '@hamur/ui-react/table-of-contents'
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
  const [current, setCurrent] = useState<string | null>('toc-hash-before')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const write = (value: string | null, details: { reason: string }) => {
    setCurrent(value)
    clearTimeout(timer.current)
    if (value === null || details.reason !== 'scroll') return
    timer.current = setTimeout(() => {
      history.replaceState(history.state, '', `${location.pathname}${location.search}#${value}`)
    }, 300)
  }

  return (
    <div className="toc-compact">
      <div className="toc-split">
        <TableOfContents.Root
          className="toc"
          defaultValue="toc-hash-before"
          {...play('Root', { onValueChange: write })}
        >
          <TableOfContents.List className="toc-list" {...play('List')}>
            {SECTIONS.map((section) => (
              <TableOfContents.Item key={section.id} className="toc-item" {...play('Item')}>
                <TableOfContents.Link className="toc-link" href={`#${section.id}`} {...play('Link')}>
                  {section.title}
                </TableOfContents.Link>
              </TableOfContents.Item>
            ))}
          </TableOfContents.List>
        </TableOfContents.Root>
        <div className="toc-box" role="region" aria-label="A recipe" tabIndex={0}>
          {SECTIONS.map((section) => (
            <section key={section.id} className="toc-section">
              <h3 id={section.id}>{section.title}</h3>
              {section.text.map((text) => (
                <p key={text} className="toc-text">
                  {text}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
      <p className="muted">
        Current fragment: <code>#{current}</code>
      </p>
    </div>
  )
}
