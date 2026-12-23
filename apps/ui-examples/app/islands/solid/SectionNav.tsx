import { createSignal, For } from 'solid-js'
import { SectionNav } from '@hamur/ui-solid/section-nav'
import { play } from './_play'

const sections = [
  { id: 'source', label: 'Code', count: 0 },
  { id: 'issues', label: 'Issues', count: 12 },
  { id: 'pulls', label: 'Pull requests', count: 3 },
  { id: 'settings', label: 'Settings', count: 0 },
]

export default function SectionNavExample() {
  const [active, setActive] = createSignal('source')

  function choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }

  return (
    <div class="stack section-nav-frame">
      <SectionNav.Root class="section-nav" aria-label="Repository" {...play('Root')}>
        <SectionNav.List class="section-nav-list" {...play('List')}>
          <For each={sections}>
            {(section) => (
              <SectionNav.Item class="section-nav-item" {...play('Item')}>
                <SectionNav.Link
                  class="section-nav-link"
                  href={`#${section.id}`}
                  active={section.id === active()}
                  onClick={(event) => choose(event, section.id)}
                  {...play('Link')}
                >
                  {section.label}
                  {section.count > 0 && (
                    <>
                      {' '}
                      <span class="section-nav-count">
                        {section.count}
                        <span class="section-nav-sr"> open</span>
                      </span>
                    </>
                  )}
                </SectionNav.Link>
              </SectionNav.Item>
            )}
          </For>
          <SectionNav.Indicator
            class="section-nav-indicator"
            renderBeforeHydration
            {...play('Indicator')}
          />
        </SectionNav.List>
      </SectionNav.Root>
      <p class="muted">Showing: {sections.find((entry) => entry.id === active())?.label}</p>
    </div>
  )
}
