import { useState } from 'react'
import { Drawer } from '@hamur/ui-react/drawer'
import { DrillDownMenu } from '@hamur/ui-react/drill-down-menu'
import { NavigationMenu } from '@hamur/ui-react/navigation-menu'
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
  const [route, setRoute] = useState('#boots')
  const [open, setOpen] = useState(false)
  const go = (href: string) => {
    setRoute(href)
    setOpen(false)
  }
  return (
    <div className="drill-down-page drill-down-page-resize">
      <div className="drill-down-bar">
        <Drawer.Root swipeDirection="left" open={open} onOpenChange={setOpen}>
          <Drawer.Trigger className="drill-down-bar-button drill-down-narrow">Menu</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Backdrop className="drill-down-backdrop" />
            <Drawer.Viewport className="drill-down-drawer-viewport">
              <Drawer.Popup className="drill-down-drawer">
                <Drawer.Content>
                  <div className="drill-down-drawer-head">
                    <Drawer.Title className="drill-down-drawer-title">Shop</Drawer.Title>
                    <Drawer.Close className="drill-down-bar-button">Close</Drawer.Close>
                  </div>
                  <DrillDownMenu.Root
                    className="drill-down"
                    aria-label="Departments"
                    defaultPath={PATHS[route]}
                    {...play('Root')}
                  >
                    <DrillDownMenu.Viewport className="drill-down-viewport" {...play('Viewport')}>
                      {LEVELS.map((level) => (
                        <DrillDownMenu.Level
                          key={level.value ?? ''}
                          value={level.value}
                          className="drill-down-level"
                          {...play('Level')}
                        >
                          {level.back && (
                            <>
                              <DrillDownMenu.Back className="drill-down-back" {...play('Back')}>
                                {level.back}
                              </DrillDownMenu.Back>
                              <DrillDownMenu.Title
                                className="drill-down-heading"
                                {...play('Title')}
                              >
                                {level.title}
                              </DrillDownMenu.Title>
                            </>
                          )}
                          <DrillDownMenu.List className="drill-down-list" {...play('List')}>
                            {level.links.map(([href, label]) => (
                              <DrillDownMenu.Item
                                key={href}
                                className="drill-down-entry"
                                {...play('Item')}
                              >
                                <DrillDownMenu.Link
                                  className="drill-down-link"
                                  href={href}
                                  active={route === href}
                                  onClick={(event) => {
                                    event.preventDefault()
                                    go(href)
                                  }}
                                  {...play('Link')}
                                >
                                  {label}
                                </DrillDownMenu.Link>
                              </DrillDownMenu.Item>
                            ))}
                            {level.opens.map(([value, label]) => (
                              <DrillDownMenu.Item
                                key={value}
                                className="drill-down-entry"
                                {...play('Item')}
                              >
                                <DrillDownMenu.Trigger
                                  className="drill-down-trigger"
                                  value={value}
                                  {...play('Trigger')}
                                >
                                  {label}
                                </DrillDownMenu.Trigger>
                              </DrillDownMenu.Item>
                            ))}
                          </DrillDownMenu.List>
                        </DrillDownMenu.Level>
                      ))}
                    </DrillDownMenu.Viewport>
                  </DrillDownMenu.Root>
                </Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
        <strong>Outfitters</strong>
        <NavigationMenu.Root className="drill-down-wide" aria-label="Departments">
          <NavigationMenu.List className="drill-down-sections">
            {SECTIONS.map((section) => (
              <NavigationMenu.Item key={section.value} value={section.value}>
                <NavigationMenu.Trigger className="drill-down-section">
                  {section.title}
                </NavigationMenu.Trigger>
                <NavigationMenu.Content className="drill-down-pane">
                  {section.links.map(([href, label]) => (
                    <NavigationMenu.Link
                      key={href}
                      className="drill-down-link"
                      href={href}
                      active={route === href}
                      closeOnClick
                      onClick={(event) => {
                        event.preventDefault()
                        go(href)
                      }}
                    >
                      {label}
                    </NavigationMenu.Link>
                  ))}
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            ))}
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner className="drill-down-positioner" sideOffset={8}>
              <NavigationMenu.Popup className="drill-down-popup">
                <NavigationMenu.Viewport className="drill-down-panes" />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      </div>
      <p className="drill-down-current">Current page: {LABELS[route]}</p>
    </div>
  )
}
