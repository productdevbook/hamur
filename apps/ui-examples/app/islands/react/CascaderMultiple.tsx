import * as React from 'react'
import { Cascader } from '@hamur/ui-react/cascader'
import { play } from './_play'

const labels: Record<string, string> = {
  americas: 'Americas',
  canada: 'Canada',
  mexico: 'Mexico',
  brazil: 'Brazil',
  europe: 'Europe',
  france: 'France',
  germany: 'Germany',
  spain: 'Spain',
  asia: 'Asia',
  japan: 'Japan',
  korea: 'Korea',
}
const children: Record<string, string[]> = {
  americas: ['canada', 'mexico', 'brazil'],
  europe: ['france', 'germany', 'spain'],
  asia: ['japan', 'korea'],
}
const roots = ['americas', 'europe', 'asia']

export default function CascaderMultipleExample() {
  const [value, setValue] = React.useState<string[]>(['france'])
  return (
    <div className="stack">
      {/* With cascade, checking a region checks its countries; "parents" keeps a whole region as one value. */}
      <Cascader.Root
        items={roots}
        getItemChildren={(item: string) => children[item]}
        itemToStringLabel={(item: string) => labels[item]}
        multiple
        cascade
        cascadeValue="parents"
        value={value}
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <div className="field">
          <Cascader.Label className="select-label" {...play('Label')}>
            Markets
          </Cascader.Label>
          <Cascader.Trigger className="select" {...play('Trigger')}>
            <Cascader.Value
              className="select-value cascader-value"
              placeholder="Choose markets"
              {...play('Value')}
            />
            <Cascader.Icon className="select-icon" {...play('Icon')} />
          </Cascader.Trigger>
        </div>
        <Cascader.Portal {...play('Portal')}>
          <Cascader.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
            <Cascader.Popup className="select-popup cascader-popup" {...play('Popup')}>
              <Cascader.Columns
                className="cascader-columns"
                aria-label="Markets"
                {...play('Columns')}
              >
                {(column) => (
                  <Cascader.Column
                    key={column.level}
                    column={column}
                    className="cascader-column"
                    {...play('Column')}
                  >
                    {(item: string) => (
                      <Cascader.Item
                        key={item}
                        value={item}
                        className="cascader-item"
                        {...play('Item')}
                      >
                        <Cascader.ItemIndicator
                          keepMounted
                          className="tree-check"
                          {...play('ItemIndicator')}
                        >
                          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                            <path className="tree-check-mark" d="M3 8.5l3 3 7-7" />
                            <path className="tree-check-dash" d="M4 8h8" />
                          </svg>
                        </Cascader.ItemIndicator>
                        <Cascader.ItemText className="cascader-item-text" {...play('ItemText')} />
                        <Cascader.ItemIcon className="cascader-item-icon" {...play('ItemIcon')}>
                          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                            <path d="M6 4l4 4-4 4" />
                          </svg>
                        </Cascader.ItemIcon>
                      </Cascader.Item>
                    )}
                  </Cascader.Column>
                )}
              </Cascader.Columns>
            </Cascader.Popup>
          </Cascader.Positioner>
        </Cascader.Portal>
      </Cascader.Root>
      <p className="muted">Value: {value.length ? value.join(', ') : '(none)'}</p>
    </div>
  )
}
