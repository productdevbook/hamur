import * as React from 'react'
import { SectionNav } from '@hamur/ui-react/section-nav'
import { play } from './_play'

const sections = [
  { id: 'source', label: 'Code', count: 0 },
  { id: 'issues', label: 'Issues', count: 12 },
  { id: 'pulls', label: 'Pull requests', count: 3 },
  { id: 'settings', label: 'Settings', count: 0 },
]

export default function SectionNavExample() {
  const [active, setActive] = React.useState('source')

  function choose(event: React.MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }

  return (
    <div className="stack section-nav-frame">
      <SectionNav.Root className="section-nav" aria-label="Repository" {...play('Root')}>
        <SectionNav.List className="section-nav-list" {...play('List')}>
          {sections.map((section) => (
            <SectionNav.Item key={section.id} className="section-nav-item" {...play('Item')}>
              <SectionNav.Link
                className="section-nav-link"
                href={`#${section.id}`}
                active={section.id === active}
                onClick={(event) => choose(event, section.id)}
                {...play('Link')}
              >
                {section.label}
                {section.count > 0 && (
                  <>
                    {' '}
                    <span className="section-nav-count">
                      {section.count}
                      <span className="section-nav-sr"> open</span>
                    </span>
                  </>
                )}
              </SectionNav.Link>
            </SectionNav.Item>
          ))}
          <SectionNav.Indicator
            className="section-nav-indicator"
            renderBeforeHydration
            {...play('Indicator')}
          />
        </SectionNav.List>
      </SectionNav.Root>
      <p className="muted">Showing: {sections.find((entry) => entry.id === active)?.label}</p>
    </div>
  )
}
