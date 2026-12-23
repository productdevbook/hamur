import * as React from 'react'
import { SectionNav } from '@hamur/ui-react/section-nav'
import { play } from './_play'

const sections = [
  { id: 'source', label: 'Code' },
  { id: 'issues', label: 'Issues' },
  { id: 'pulls', label: 'Pull requests' },
  { id: 'runs', label: 'Actions' },
  { id: 'projects', label: 'Projects' },
  { id: 'wiki', label: 'Wiki' },
  { id: 'security', label: 'Security' },
  { id: 'settings', label: 'Settings' },
]

export default function SectionNavScrollExample() {
  const [active, setActive] = React.useState('security')

  function choose(event: React.MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }

  return (
    <div className="stack section-nav-frame section-nav-frame-narrow">
      <SectionNav.Root className="section-nav" aria-label="Repository" {...play('Root')}>
        <SectionNav.List className="section-nav-list section-nav-strip" {...play('List')}>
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
              </SectionNav.Link>
            </SectionNav.Item>
          ))}
          <SectionNav.Indicator className="section-nav-indicator" {...play('Indicator')} />
        </SectionNav.List>
      </SectionNav.Root>
      <p className="muted">Showing: {sections.find((entry) => entry.id === active)?.label}</p>
    </div>
  )
}
