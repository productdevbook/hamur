import * as React from 'react'
import { Cascader } from '@hamur/ui-react/cascader'
import { play } from '../play'

const labels: Record<string, string> = {
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  antarctica: 'Antarctica',
}
// What the server would answer; the columns ask for a parent's children when it is highlighted.
const server: Record<string, string[]> = {
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin'],
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
}
const roots = ['europe', 'asia', 'antarctica']

function fetchChildren(value: string, signal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

export default function CascaderLazyExample() {
  const [loaded, setLoaded] = React.useState<Record<string, string[]>>({})
  const [value, setValue] = React.useState<string | null>(null)
  const loadChildren = async (item: string, { signal }: { signal: AbortSignal }) => {
    const items = await fetchChildren(item, signal)
    setLoaded((previous) => ({ ...previous, [item]: items }))
    return items
  }
  return (
    <div className="stack">
      {/* No Trigger and no Popup: the columns are the control. null marks children not loaded yet. */}
      <Cascader.Root
        items={roots}
        getItemChildren={(item: string) => loaded[item] ?? (server[item] ? null : undefined)}
        itemToStringLabel={(item: string) => labels[item]}
        loadChildren={loadChildren}
        value={value}
        {...play('Root', { onValueChange: (next: string | null) => setValue(next) })}
      >
        <Cascader.Label className="select-label" {...play('Label')}>
          Office
        </Cascader.Label>
        <Cascader.Columns className="cascader-columns inline" {...play('Columns')}>
          {(column) => (
            <Cascader.Column
              key={column.level}
              column={column}
              className="cascader-column"
              {...play('Column')}
            >
              {(item: string) => (
                <Cascader.Item key={item} value={item} className="cascader-item" {...play('Item')}>
                  <Cascader.ItemText className="cascader-item-text" {...play('ItemText')} />
                  <Cascader.ItemIndicator
                    className="cascader-item-indicator"
                    {...play('ItemIndicator')}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M3 8.5l3 3 7-7" />
                    </svg>
                  </Cascader.ItemIndicator>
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
      </Cascader.Root>
      <p className="muted">Office: {value === null ? '(none)' : labels[value]}</p>
    </div>
  )
}
