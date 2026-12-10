import { Select } from '@hamur/ui-react/select'
import { play } from '../play'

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
      <div className="field">
        <Select.Label className="select-label" {...play('Label')}>
          Shipping method
        </Select.Label>
        <Select.Trigger className="select select-tall" {...play('Trigger')}>
          <Select.Value className="select-value" {...play('Value')}>
            {(method: ShippingMethod) => (
              <span className="select-value-text">
                <span>{method.name}</span>
                <span className="select-value-secondary">
                  {method.duration} ({method.price})
                </span>
              </span>
            )}
          </Select.Value>
          <Select.Icon className="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup className="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow className="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List className="select-list" {...play('List')}>
              {shippingMethods.map((method) => (
                <Select.Item
                  key={method.id}
                  value={method}
                  className="select-item"
                  {...play('Item')}
                >
                  <Select.ItemIndicator
                    className="select-item-indicator"
                    {...play('ItemIndicator')}
                  >
                    ✓
                  </Select.ItemIndicator>
                  <Select.ItemText
                    className="select-item-text select-value-text"
                    {...play('ItemText')}
                  >
                    <span>{method.name}</span>
                    <span className="select-value-secondary">
                      {method.duration} ({method.price})
                    </span>
                  </Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
            <Select.ScrollDownArrow className="select-scroll-arrow" {...play('ScrollDownArrow')} />
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
