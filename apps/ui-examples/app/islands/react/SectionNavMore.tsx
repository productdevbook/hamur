import * as React from 'react'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { Popover } from '@hamur/ui-react/popover'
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

export default function SectionNavMoreExample() {
  const [active, setActive] = React.useState('source')

  function choose(event: React.MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }
  const [open, setOpen] = React.useState(false)

  return (
    <div className="stack">
      <div className="section-nav-frame section-nav-frame-resize">
        <SectionNav.Root className="section-nav" aria-label="Repository" {...play('Root')}>
          <OverflowList.Root
            render={<SectionNav.List className="section-nav-list section-nav-list-more" />}
          >
            {sections.map((section) => (
              <OverflowList.Item
                key={section.id}
                value={section.id}
                pinned={section.id === active}
                className="section-nav-item"
                render={<SectionNav.Item />}
              >
                <SectionNav.Link
                  className="section-nav-link"
                  href={`#${section.id}`}
                  active={section.id === active}
                  onClick={(event) => choose(event, section.id)}
                  {...play('Link')}
                >
                  {section.label}
                </SectionNav.Link>
              </OverflowList.Item>
            ))}
            <OverflowList.Indicator className="section-nav-more" render={<li />}>
              {(state) => (
                <Popover.Root open={open} onOpenChange={setOpen}>
                  <Popover.Trigger className="section-nav-more-button" aria-label={state.label}>
                    More
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner sideOffset={6} align="end">
                      <Popover.Popup className="section-nav-popover" aria-label="More sections">
                        <ul className="section-nav-more-list">
                          <OverflowList.HiddenItems>
                            {(entry) => (
                              <li key={entry.index}>
                                <a
                                  className="section-nav-more-link"
                                  href={`#${entry.value}`}
                                  onClick={(event) => {
                                    choose(event, entry.value ?? '')
                                    setOpen(false)
                                  }}
                                >
                                  {sections.find((section) => section.id === entry.value)?.label}
                                </a>
                              </li>
                            )}
                          </OverflowList.HiddenItems>
                        </ul>
                      </Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              )}
            </OverflowList.Indicator>
            <SectionNav.Indicator className="section-nav-indicator" {...play('Indicator')} />
          </OverflowList.Root>
        </SectionNav.Root>
      </div>
      <p className="muted">Showing: {sections.find((entry) => entry.id === active)?.label}</p>
    </div>
  )
}
