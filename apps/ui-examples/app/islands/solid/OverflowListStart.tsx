import { For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { OverflowList } from '@hamur/ui-solid/overflow-list'
import { play } from './_play'

const trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']

function Crumb(props: { name: string; pinned?: boolean }) {
  return (
    <OverflowList.Item
      value={props.name}
      pinned={props.pinned}
      class="overflow-list-crumb"
      {...play('Item')}
    >
      <a class="breadcrumb-link" href={`#${props.name}`}>
        {props.name}
      </a>
    </OverflowList.Item>
  )
}

export default function OverflowListStartExample() {
  return (
    <div class="stack">
      <div class="overflow-list-frame">
        <nav aria-label="Breadcrumb">
          <OverflowList.Root class="overflow-list" collapseFrom="start" {...play('Root')}>
            <Crumb name={trail[0]} pinned />
            <OverflowList.Indicator class="overflow-list-crumb" {...play('Indicator')}>
              {(state) => (
                <Menu.Root>
                  <Menu.Trigger class="breadcrumb-ellipsis-trigger" aria-label={state.label}>
                    …
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner sideOffset={6}>
                      <Menu.Popup class="menu">
                        <OverflowList.HiddenItems>
                          {(entry) => <Menu.Item class="menu-item">{entry.value}</Menu.Item>}
                        </OverflowList.HiddenItems>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              )}
            </OverflowList.Indicator>
            <For each={trail.slice(1, -1)}>{(name) => <Crumb name={name} />}</For>
            <Crumb name={trail[trail.length - 1]} pinned />
          </OverflowList.Root>
        </nav>
      </div>
      <p class="muted">The first and last crumbs stay; the rest hide from the start.</p>
    </div>
  )
}
