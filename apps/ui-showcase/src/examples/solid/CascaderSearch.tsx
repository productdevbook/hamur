import { Cascader } from '@hamur/ui-solid/cascader'
import { play } from '../play'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  kyoto: 'Kyoto',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  munich: 'Munich',
  americas: 'Americas',
  canada: 'Canada',
  toronto: 'Toronto',
  vancouver: 'Vancouver',
  brazil: 'Brazil',
  'sao-paulo': 'São Paulo',
  rio: 'Rio de Janeiro',
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka', 'kyoto'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
  americas: ['canada', 'brazil'],
  canada: ['toronto', 'vancouver'],
  brazil: ['sao-paulo', 'rio'],
}
const roots = ['asia', 'europe', 'americas']

export default function CascaderSearchExample() {
  return (
    // Typing replaces the columns with one list of the cities whose path matches, shown as paths.
    <Cascader.Root
      items={roots}
      getItemChildren={(value: string) => children[value]}
      itemToStringLabel={(value: string) => labels[value]}
      {...play('Root')}
    >
      <div class="field">
        <Cascader.Label class="select-label" {...play('Label')}>
          Destination
        </Cascader.Label>
        <Cascader.Trigger class="select" {...play('Trigger')}>
          <Cascader.Value
            class="select-value cascader-value"
            placeholder="Choose a city"
            {...play('Value')}
          />
          <Cascader.Icon class="select-icon" {...play('Icon')} />
        </Cascader.Trigger>
      </div>
      <Cascader.Portal {...play('Portal')}>
        <Cascader.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Cascader.Popup class="select-popup cascader-popup" {...play('Popup')}>
            <Cascader.Input
              class="input cascader-input"
              placeholder="Search cities"
              aria-label="Search cities"
              {...play('Input')}
            />
            <Cascader.Columns class="cascader-columns" aria-label="Places" {...play('Columns')}>
              {(column) => (
                <Cascader.Column column={column} class="cascader-column" {...play('Column')}>
                  {(value: string) => (
                    <Cascader.Item value={value} class="cascader-item" {...play('Item')}>
                      <Cascader.ItemText class="cascader-item-text" {...play('ItemText')} />
                      <Cascader.ItemIndicator
                        class="cascader-item-indicator"
                        {...play('ItemIndicator')}
                      >
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                          <path d="M3 8.5l3 3 7-7" />
                        </svg>
                      </Cascader.ItemIndicator>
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
            <Cascader.Empty class="cascader-empty" {...play('Empty')}>
              No cities found
            </Cascader.Empty>
          </Cascader.Popup>
        </Cascader.Positioner>
      </Cascader.Portal>
    </Cascader.Root>
  )
}
