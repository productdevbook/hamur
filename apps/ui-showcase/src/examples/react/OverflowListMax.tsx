import * as React from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { play } from '../play'

const photos = ['Beach', 'Forest', 'Harbor', 'Market', 'Station', 'Summit', 'Bridge']

export default function OverflowListMaxExample() {
  const [max, setMax] = React.useState(3)

  return (
    <div className="stack">
      <div className="overflow-list-frame overflow-list-wide">
        <OverflowList.Root
          className="overflow-list"
          labels={{ indicator: '{count} more items' }}
          maxVisibleItems={max}
          {...play('Root')}
        >
          {photos.map((photo) => (
            <OverflowList.Item
              key={photo}
              value={photo}
              className="overflow-list-chip"
              {...play('Item')}
            >
              {photo}
            </OverflowList.Item>
          ))}
          <OverflowList.Indicator className="overflow-list-indicator" {...play('Indicator')}>
            {(state) => (
              <Menu.Root>
                <Menu.Trigger className="button" aria-label={state.label}>
                  {state.hiddenCount} more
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
        </OverflowList.Root>
      </div>
      <div className="overflow-list-controls">
        <button
          type="button"
          className="button"
          disabled={max <= 1}
          onClick={() => setMax((current) => current - 1)}
        >
          Show fewer
        </button>
        <button
          type="button"
          className="button"
          disabled={max >= photos.length}
          onClick={() => setMax((current) => current + 1)}
        >
          Show more
        </button>
      </div>
      <p className="muted">Showing at most {max} of 7 photos.</p>
    </div>
  )
}
