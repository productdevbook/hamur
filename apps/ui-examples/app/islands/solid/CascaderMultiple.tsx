import { createSignal } from 'solid-js'
import { Cascader } from '@hamur/ui-solid/cascader'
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
  const [value, setValue] = createSignal<string[]>(['france'])
  return (
    <div class="stack">
      {/* With cascade, checking a region checks its countries; "parents" keeps a whole region as one value. */}
      <Cascader.Root
        items={roots}
        getItemChildren={(item: string) => children[item]}
        itemToStringLabel={(item: string) => labels[item]}
        multiple
        cascade
        cascadeValue="parents"
        value={value()}
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <div class="field">
          <Cascader.Label class="select-label" {...play('Label')}>
            Markets
          </Cascader.Label>
          <Cascader.Trigger class="select" {...play('Trigger')}>
            <Cascader.Value
              class="select-value cascader-value"
              placeholder="Choose markets"
              {...play('Value')}
            />
            <Cascader.Icon class="select-icon" {...play('Icon')} />
          </Cascader.Trigger>
        </div>
        <Cascader.Portal {...play('Portal')}>
          <Cascader.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
            <Cascader.Popup class="select-popup cascader-popup" {...play('Popup')}>
              <Cascader.Columns class="cascader-columns" aria-label="Markets" {...play('Columns')}>
                {(column) => (
                  <Cascader.Column column={column} class="cascader-column" {...play('Column')}>
                    {(item: string) => (
                      <Cascader.Item value={item} class="cascader-item" {...play('Item')}>
                        <Cascader.ItemIndicator
                          keepMounted
                          class="tree-check"
                          {...play('ItemIndicator')}
                        >
                          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                            <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                            <path class="tree-check-dash" d="M4 8h8" />
                          </svg>
                        </Cascader.ItemIndicator>
                        <Cascader.ItemText class="cascader-item-text" {...play('ItemText')} />
                        <Cascader.ItemIcon class="cascader-item-icon" {...play('ItemIcon')}>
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
      <p class="muted">Value: {value().length ? value().join(', ') : '(none)'}</p>
    </div>
  )
}
