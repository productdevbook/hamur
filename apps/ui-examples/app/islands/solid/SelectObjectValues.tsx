import { For } from 'solid-js'
import { Select } from '@hamur/ui-solid/select'
import { play } from './_play'

interface ShippingMethod {
  id: string
  name: string
  duration: string
  price: string
}

const shippingMethods: ShippingMethod[] = [
  { id: 'standard', name: 'Standard', duration: 'Delivers in 4-6 business days', price: '$4.99' },
  { id: 'express', name: 'Express', duration: 'Delivers in 2-3 business days', price: '$9.99' },
  { id: 'overnight', name: 'Overnight', duration: 'Delivers next business day', price: '$19.99' },
]

export default function SelectObjectValuesExample() {
  return (
    <Select.Root
      defaultValue={shippingMethods[0]}
      itemToStringValue={(item: ShippingMethod) => item.id}
      {...play('Root')}
    >
      <div class="field">
        <Select.Label class="select-label" {...play('Label')}>
          Shipping method
        </Select.Label>
        <Select.Trigger class="select select-tall" {...play('Trigger')}>
          <Select.Value class="select-value" {...play('Value')}>
            {(method: ShippingMethod) => (
              <span class="select-value-text">
                <span>{method.name}</span>
                <span class="select-value-secondary">
                  {method.duration} ({method.price})
                </span>
              </span>
            )}
          </Select.Value>
          <Select.Icon class="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup class="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow class="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List class="select-list" {...play('List')}>
              <For each={shippingMethods}>
                {(method) => (
                  <Select.Item value={method} class="select-item" {...play('Item')}>
                    <Select.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>
                      ✓
                    </Select.ItemIndicator>
                    <Select.ItemText
                      class="select-item-text select-value-text"
                      {...play('ItemText')}
                    >
                      <span>{method.name}</span>
                      <span class="select-value-secondary">
                        {method.duration} ({method.price})
                      </span>
                    </Select.ItemText>
                  </Select.Item>
                )}
              </For>
            </Select.List>
            <Select.ScrollDownArrow class="select-scroll-arrow" {...play('ScrollDownArrow')} />
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
