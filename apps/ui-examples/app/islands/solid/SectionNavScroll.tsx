import { createSignal, For } from 'solid-js'
import { SectionNav } from '@hamur/ui-solid/section-nav'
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
  const [active, setActive] = createSignal('security')

  function choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }

  return (
    <div class="stack section-nav-frame section-nav-frame-narrow">
      <SectionNav.Root class="section-nav" aria-label="Repository" {...play('Root')}>
        <SectionNav.List class="section-nav-list section-nav-strip" {...play('List')}>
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
                </SectionNav.Link>
              </SectionNav.Item>
            )}
          </For>
          <SectionNav.Indicator class="section-nav-indicator" {...play('Indicator')} />
        </SectionNav.List>
      </SectionNav.Root>
      <p class="muted">Showing: {sections.find((entry) => entry.id === active())?.label}</p>
    </div>
  )
}
