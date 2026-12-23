import { createSignal, For } from 'solid-js'
import { OverflowList } from '@hamur/ui-solid/overflow-list'
import { Popover } from '@hamur/ui-solid/popover'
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

const list = (props: Record<string, unknown>) => (
  <SectionNav.List {...props} class="section-nav-list section-nav-list-more" />
)
const item = (props: Record<string, unknown>) => <SectionNav.Item {...props} />
const li = (props: Record<string, unknown>) => <li {...props} />

export default function SectionNavMoreExample() {
  const [active, setActive] = createSignal('source')

  function choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActive(id)
  }
  const [open, setOpen] = createSignal(false)

  return (
    <div class="stack">
      <div class="section-nav-frame section-nav-frame-resize">
        <SectionNav.Root class="section-nav" aria-label="Repository" {...play('Root')}>
          <OverflowList.Root render={list}>
            <For each={sections}>
              {(section) => (
                <OverflowList.Item
                  value={section.id}
                  pinned={section.id === active()}
                  class="section-nav-item"
                  render={item}
                >
                  <SectionNav.Link
                    class="section-nav-link"
                    href={`#${section.id}`}
                    active={section.id === active()}
                    onClick={(event) => choose(event, section.id)}
                    {...play('Link')}
                  >
                    {section.label}
                  </SectionNav.Link>
                </OverflowList.Item>
              )}
            </For>
            <OverflowList.Indicator class="section-nav-more" render={li}>
              {(state) => (
                <Popover.Root open={open()} onOpenChange={(next) => setOpen(next)}>
                  <Popover.Trigger class="section-nav-more-button" aria-label={state.label}>
                    More
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner sideOffset={6} align="end">
                      <Popover.Popup class="section-nav-popover" aria-label="More sections">
                        <ul class="section-nav-more-list">
                          <OverflowList.HiddenItems>
                            {(entry) => (
                              <li>
                                <a
                                  class="section-nav-more-link"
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
            <SectionNav.Indicator class="section-nav-indicator" {...play('Indicator')} />
          </OverflowList.Root>
        </SectionNav.Root>
      </div>
      <p class="muted">Showing: {sections.find((entry) => entry.id === active())?.label}</p>
    </div>
  )
}
