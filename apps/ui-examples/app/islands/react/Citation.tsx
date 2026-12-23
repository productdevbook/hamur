import { Citation } from '@hamur/ui-react/citation'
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
      <div className="citation-demo">
        <p className="citation-answer">
          A footnote is a link in superscript that leads to its note and back.{' '}
          <Citation.Trigger className="citation-marker" sources="html" {...play('Trigger')} /> A
          preview that opens on hover must also open from the keyboard.{' '}
          <Citation.Trigger
            className="citation-marker"
            sources={['wcag', 'aria']}
            {...play('Trigger')}
          />
        </p>
        <Citation.List className="citation-list" {...play('List')}>
          {sources.map((source) => (
            <Citation.ListItem
              key={source.id}
              className="citation-entry"
              source={source.id}
              {...play('ListItem')}
            >
              <a className="citation-link" href={source.href}>
                {source.title}
              </a>{' '}
              <Citation.BackLink className="citation-link" {...play('BackLink')} />
            </Citation.ListItem>
          ))}
        </Citation.List>
      </div>
      <Citation.Portal {...play('Portal')}>
        <Citation.Positioner sideOffset={8} {...play('Positioner')}>
          <Citation.Popup className="citation-popup" {...play('Popup')}>
            <Citation.Arrow className="citation-arrow" {...play('Arrow')} />
            <Citation.Title className="popover-title" {...play('Title')} />
            {sources.map((source) => (
              <Citation.Page key={source.id} source={source.id} {...play('Page')}>
                <a className="citation-link" href={source.href}>
                  {source.title}
                </a>
                <p className="muted">{source.excerpt}</p>
              </Citation.Page>
            ))}
            <div className="citation-pager">
              <Citation.Previous className="citation-control" {...play('Previous')}>
                ‹
              </Citation.Previous>
              <Citation.Next className="citation-control" {...play('Next')}>
                ›
              </Citation.Next>
              <Citation.Status className="citation-status" {...play('Status')} />
            </div>
            <div className="citation-actions">
              <Citation.ListLink className="citation-link" {...play('ListLink')} />
              <Citation.Close className="citation-control" {...play('Close')}>
                Close
              </Citation.Close>
            </div>
          </Citation.Popup>
        </Citation.Positioner>
      </Citation.Portal>
    </Citation.Root>
  )
}
