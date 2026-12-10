import { Breadcrumb } from '@hamur/ui-react/breadcrumb'
import { Menu } from '@hamur/ui-react/menu'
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
      <Breadcrumb.List className="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Collection
          items={levels}
          maxItems={4}
          itemsAfterCollapse={2}
          {...play('Collection')}
        >
          {(entry) => (
            <>
              {(entry.type === 'ellipsis' ? entry.start === 0 : entry.first) ? null : (
                <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')} />
              )}
              <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
                {entry.type === 'ellipsis' ? (
                  <Menu.Root>
                    <Menu.Trigger className="breadcrumb-ellipsis-trigger" aria-label={entry.label}>
                      <Breadcrumb.Ellipsis {...play('Ellipsis')} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Positioner sideOffset={6} align="start">
                        <Menu.Popup className="menu">
                          {entry.items.map((level) => (
                            <Menu.LinkItem
                              key={level.href}
                              className="menu-item breadcrumb-menu-link"
                              href={level.href}
                            >
                              {level.label}
                            </Menu.LinkItem>
                          ))}
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Root>
                ) : entry.last ? (
                  <Breadcrumb.Page className="breadcrumb-page" {...play('Page')}>
                    {entry.item.label}
                  </Breadcrumb.Page>
                ) : (
                  <Breadcrumb.Link
                    className="breadcrumb-link"
                    href={entry.item.href}
                    {...play('Link')}
                  >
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
