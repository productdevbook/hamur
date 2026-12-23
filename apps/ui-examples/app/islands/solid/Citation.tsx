import { For } from 'solid-js'
import { Citation } from '@hamur/ui-solid/citation'
import { play } from './_play'

const sources = [
  {
    id: 'html',
    title: 'HTML Living Standard',
    href: 'https://html.spec.whatwg.org/multipage/semantics-other.html',
    excerpt: 'HTML does not have a dedicated mechanism for marking up footnotes.',
  },
  {
    id: 'wcag',
    title: 'WCAG 2.2',
    href: 'https://www.w3.org/TR/WCAG22/',
    excerpt: 'Content shown on hover or focus can be dismissed, hovered and stays in place.',
  },
  {
    id: 'aria',
    title: 'WAI-ARIA 1.2',
    href: 'https://www.w3.org/TR/wai-aria-1.2/',
    excerpt: 'A window that takes over the page needs an accessible name.',
  },
]

export default function CitationExample() {
  return (
    <Citation.Root sources={sources} references={['html', ['wcag', 'aria']]} {...play('Root')}>
      <div class="citation-demo">
        <p class="citation-answer">
          A footnote is a link in superscript that leads to its note and back.{' '}
          <Citation.Trigger class="citation-marker" sources="html" {...play('Trigger')} /> A preview
          that opens on hover must also open from the keyboard.{' '}
          <Citation.Trigger
            class="citation-marker"
            sources={['wcag', 'aria']}
            {...play('Trigger')}
          />
        </p>
        <Citation.List class="citation-list" {...play('List')}>
          <For each={sources}>
            {(source) => (
              <Citation.ListItem class="citation-entry" source={source.id} {...play('ListItem')}>
                <a class="citation-link" href={source.href}>
                  {source.title}
                </a>{' '}
                <Citation.BackLink class="citation-link" {...play('BackLink')} />
              </Citation.ListItem>
            )}
          </For>
        </Citation.List>
      </div>
      <Citation.Portal {...play('Portal')}>
        <Citation.Positioner sideOffset={8} {...play('Positioner')}>
          <Citation.Popup class="citation-popup" {...play('Popup')}>
            <Citation.Arrow class="citation-arrow" {...play('Arrow')} />
            <Citation.Title class="popover-title" {...play('Title')} />
            <For each={sources}>
              {(source) => (
                <Citation.Page source={source.id} {...play('Page')}>
                  <a class="citation-link" href={source.href}>
                    {source.title}
                  </a>
                  <p class="muted">{source.excerpt}</p>
                </Citation.Page>
              )}
            </For>
            <div class="citation-pager">
              <Citation.Previous class="citation-control" {...play('Previous')}>
                ‹
              </Citation.Previous>
              <Citation.Next class="citation-control" {...play('Next')}>
                ›
              </Citation.Next>
              <Citation.Status class="citation-status" {...play('Status')} />
            </div>
            <div class="citation-actions">
              <Citation.ListLink class="citation-link" {...play('ListLink')} />
              <Citation.Close class="citation-control" {...play('Close')}>
                Close
              </Citation.Close>
            </div>
          </Citation.Popup>
        </Citation.Positioner>
      </Citation.Portal>
    </Citation.Root>
  )
}
