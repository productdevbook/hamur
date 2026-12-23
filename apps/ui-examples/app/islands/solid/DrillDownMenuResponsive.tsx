import { createSignal, For, Show } from 'solid-js'
import { Drawer } from '@hamur/ui-solid/drawer'
import { DrillDownMenu } from '@hamur/ui-solid/drill-down-menu'
import { NavigationMenu } from '@hamur/ui-solid/navigation-menu'
import { play } from './_play'

interface Level {
  value?: string
  title?: string
  back?: string
  links: [string, string][]
  opens: [string, string][]
}

const LEVELS: Level[] = [
  {
    links: [
      ['#new', 'New in'],
      ['#sale', 'Sale'],
    ],
    opens: [
      ['men', 'Men'],
      ['women', 'Women'],
    ],
  },
  {
    value: 'men',
    title: 'Men',
    back: 'All departments',
    links: [
      ['#men', 'All Men'],
      ['#shirts', 'Shirts'],
    ],
    opens: [['shoes', 'Shoes']],
  },
  {
    value: 'shoes',
    title: 'Shoes',
    back: 'Men',
    links: [
      ['#shoes', 'All Shoes'],
      ['#boots', 'Boots'],
      ['#sneakers', 'Sneakers'],
    ],
    opens: [],
  },
  {
    value: 'women',
    title: 'Women',
    back: 'All departments',
    links: [
      ['#women', 'All Women'],
      ['#dresses', 'Dresses'],
      ['#bags', 'Bags'],
    ],
    opens: [],
  },
]

// The app knows where each page sits: the menu opens there.
const PATHS: Record<string, string[]> = {
  '#men': ['men'],
  '#shirts': ['men'],
  '#shoes': ['men', 'shoes'],
  '#boots': ['men', 'shoes'],
  '#sneakers': ['men', 'shoes'],
  '#women': ['women'],
  '#dresses': ['women'],
  '#bags': ['women'],
}

const LABELS = Object.fromEntries(LEVELS.flatMap((level) => level.links))
const SECTIONS = LEVELS.filter((level) => level.value === 'men' || level.value === 'women')

export default function DrillDownMenuResponsiveExample() {
  const [route, setRoute] = createSignal('#boots')
  const [open, setOpen] = createSignal(false)
  const go = (href: string) => {
    setRoute(href)
    setOpen(false)
  }
  return (
    <div class="drill-down-page drill-down-page-resize">
      <div class="drill-down-bar">
        <Drawer.Root swipeDirection="left" open={open()} onOpenChange={setOpen}>
          <Drawer.Trigger class="drill-down-bar-button drill-down-narrow">Menu</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Backdrop class="drill-down-backdrop" />
            <Drawer.Viewport class="drill-down-drawer-viewport">
              <Drawer.Popup class="drill-down-drawer">
                <Drawer.Content>
                  <div class="drill-down-drawer-head">
                    <Drawer.Title class="drill-down-drawer-title">Shop</Drawer.Title>
                    <Drawer.Close class="drill-down-bar-button">Close</Drawer.Close>
                  </div>
                  <DrillDownMenu.Root
                    class="drill-down"
                    aria-label="Departments"
                    defaultPath={PATHS[route()]}
                    {...play('Root')}
                  >
                    <DrillDownMenu.Viewport class="drill-down-viewport" {...play('Viewport')}>
                      <For each={LEVELS}>
                        {(level) => (
                          <DrillDownMenu.Level
                            value={level.value}
                            class="drill-down-level"
                            {...play('Level')}
                          >
                            <Show when={level.back}>
                              <DrillDownMenu.Back class="drill-down-back" {...play('Back')}>
                                {level.back}
                              </DrillDownMenu.Back>
                              <DrillDownMenu.Title class="drill-down-heading" {...play('Title')}>
                                {level.title}
                              </DrillDownMenu.Title>
                            </Show>
                            <DrillDownMenu.List class="drill-down-list" {...play('List')}>
                              <For each={level.links}>
                                {([href, label]) => (
                                  <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                                    <DrillDownMenu.Link
                                      class="drill-down-link"
                                      href={href}
                                      active={route() === href}
                                      onClick={(event: MouseEvent) => {
                                        event.preventDefault()
                                        go(href)
                                      }}
                                      {...play('Link')}
                                    >
                                      {label}
                                    </DrillDownMenu.Link>
                                  </DrillDownMenu.Item>
                                )}
                              </For>
                              <For each={level.opens}>
                                {([value, label]) => (
                                  <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                                    <DrillDownMenu.Trigger
                                      class="drill-down-trigger"
                                      value={value}
                                      {...play('Trigger')}
                                    >
                                      {label}
                                    </DrillDownMenu.Trigger>
                                  </DrillDownMenu.Item>
                                )}
                              </For>
                            </DrillDownMenu.List>
                          </DrillDownMenu.Level>
                        )}
                      </For>
                    </DrillDownMenu.Viewport>
                  </DrillDownMenu.Root>
                </Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
        <strong>Outfitters</strong>
        <NavigationMenu.Root class="drill-down-wide" aria-label="Departments">
          <NavigationMenu.List class="drill-down-sections">
            <For each={SECTIONS}>
              {(section) => (
                <NavigationMenu.Item value={section.value}>
                  <NavigationMenu.Trigger class="drill-down-section">
                    {section.title}
                  </NavigationMenu.Trigger>
                  <NavigationMenu.Content class="drill-down-pane">
                    <For each={section.links}>
                      {([href, label]) => (
                        <NavigationMenu.Link
                          class="drill-down-link"
                          href={href}
                          active={route() === href}
                          closeOnClick
                          onClick={(event: MouseEvent) => {
                            event.preventDefault()
                            go(href)
                          }}
                        >
                          {label}
                        </NavigationMenu.Link>
                      )}
                    </For>
                  </NavigationMenu.Content>
                </NavigationMenu.Item>
              )}
            </For>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner class="drill-down-positioner" sideOffset={8}>
              <NavigationMenu.Popup class="drill-down-popup">
                <NavigationMenu.Viewport class="drill-down-panes" />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      </div>
      <p class="drill-down-current">Current page: {LABELS[route()]}</p>
    </div>
  )
}
