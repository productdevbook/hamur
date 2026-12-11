import { Menu } from '@hamur/ui-react/menu'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { play } from './_play'

const trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']

function Crumb({ name, pinned }: { name: string; pinned?: boolean }) {
  return (
    <OverflowList.Item
      value={name}
      pinned={pinned}
      className="overflow-list-crumb"
      {...play('Item')}
    >
      <a className="breadcrumb-link" href={`#${name}`}>
        {name}
      </a>
    </OverflowList.Item>
  )
}

export default function OverflowListStartExample() {
  return (
    <div className="stack">
      <div className="overflow-list-frame">
        <nav aria-label="Breadcrumb">
          <OverflowList.Root className="overflow-list" collapseFrom="start" {...play('Root')}>
            <Crumb name={trail[0]} pinned />
            <OverflowList.Indicator className="overflow-list-crumb" {...play('Indicator')}>
              {(state) => (
                <Menu.Root>
                  <Menu.Trigger className="breadcrumb-ellipsis-trigger" aria-label={state.label}>
                    …
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner sideOffset={6}>
                      <Menu.Popup className="menu">
                        <OverflowList.HiddenItems>
                          {(entry) => (
                            <Menu.Item key={entry.index} className="menu-item">
                              {entry.value}
                            </Menu.Item>
                          )}
                        </OverflowList.HiddenItems>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              )}
            </OverflowList.Indicator>
            {trail.slice(1, -1).map((name) => (
              <Crumb key={name} name={name} />
            ))}
            <Crumb name={trail[trail.length - 1]} pinned />
          </OverflowList.Root>
        </nav>
      </div>
      <p className="muted">The first and last crumbs stay; the rest hide from the start.</p>
    </div>
  )
}
