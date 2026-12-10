import { For } from 'solid-js'
import { Breadcrumb } from '@hamur/ui-solid/breadcrumb'
import { Menu } from '@hamur/ui-solid/menu'
import { play } from '../play'

interface Level {
  label: string
  href: string
}

const levels: Level[] = [
  { label: 'Home', href: '#home' },
  { label: 'Docs', href: '#docs' },
  { label: 'Components', href: '#components' },
  { label: 'Navigation', href: '#navigation' },
  { label: 'Breadcrumb', href: '#breadcrumb' },
  { label: 'API', href: '#api' },
]

export default function BreadcrumbCollapsedExample() {
  return (
    <Breadcrumb.Root {...play('Root')}>
      <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Collection
          items={levels}
          maxItems={4}
          itemsAfterCollapse={2}
          {...play('Collection')}
        >
          {(entry) => (
            <>
              {(entry.type === 'ellipsis' ? entry.start === 0 : entry.first) ? null : (
                <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
              )}
              <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
                {entry.type === 'ellipsis' ? (
                  <Menu.Root>
                    <Menu.Trigger class="breadcrumb-ellipsis-trigger" aria-label={entry.label}>
                      <Breadcrumb.Ellipsis {...play('Ellipsis')} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Positioner sideOffset={6} align="start">
                        <Menu.Popup class="menu">
                          <For each={entry.items}>
                            {(level) => (
                              <Menu.LinkItem
                                class="menu-item breadcrumb-menu-link"
                                href={level.href}
                              >
                                {level.label}
                              </Menu.LinkItem>
                            )}
                          </For>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Root>
                ) : entry.last ? (
                  <Breadcrumb.Page class="breadcrumb-page" {...play('Page')}>
                    {entry.item.label}
                  </Breadcrumb.Page>
                ) : (
                  <Breadcrumb.Link class="breadcrumb-link" href={entry.item.href} {...play('Link')}>
                    {entry.item.label}
                  </Breadcrumb.Link>
                )}
              </Breadcrumb.Item>
            </>
          )}
        </Breadcrumb.Collection>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}
