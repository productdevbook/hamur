import { For } from 'solid-js'
import { TableOfContents } from '@hamur/ui-solid/table-of-contents'
import { play } from './_play'

const SECTIONS = [
  {
    id: 'toc-box-mixing',
    title: 'Mixing',
    text: [
      'Bring flour, water and starter together until no dry patch is left.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-resting',
    title: 'Resting',
    text: [
      'Cover the bowl and leave it alone, so the flour drinks the water.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-salting',
    title: 'Salting',
    text: [
      'Work the salt in with wet hands once the dough has rested.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-folding',
    title: 'Folding',
    text: [
      'Stretch one side up and fold it over, then turn the bowl and repeat.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-rising',
    title: 'Rising',
    text: [
      'Wait until the dough is half again as large and trembles when shaken.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-dividing',
    title: 'Dividing',
    text: [
      'Cut the dough in two and round each piece loosely.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-proofing',
    title: 'Proofing',
    text: [
      'Let the shaped loaves rise in the cold overnight.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-scoring',
    title: 'Scoring',
    text: [
      'Cut once, quickly, so the loaf opens where you want it to.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-cooling',
    title: 'Cooling',
    text: [
      'Leave the bread on a rack for an hour before slicing.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
]

export default function TableOfContentsScrollerExample() {
  return (
    <div class="toc-split">
      <TableOfContents.Root class="toc toc-scrolling" defaultValue="toc-box-mixing" {...play('Root')}>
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
      <div class="toc-box" role="region" aria-label="Bread, step by step" tabindex="0">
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
