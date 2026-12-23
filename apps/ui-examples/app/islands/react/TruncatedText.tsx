import { Tooltip } from '@hamur/ui-react/tooltip'
import { TruncatedText } from '@hamur/ui-react/truncated-text'
import { play } from './_play'

const ITEMS = [
  {
    label: 'Cut at the end',
    truncate: 'end',
    lines: 1,
    text: 'Quarterly revenue report, northern region, final draft',
  },
  {
    label: 'Cut after two lines',
    truncate: 'end',
    lines: 2,
    text: 'The new checkout keeps the basket while you sign in, remembers the delivery address and shows the full price, taxes included, before the last step.',
  },
  {
    label: 'Cut in the middle',
    truncate: 'middle',
    lines: 1,
    text: 'storefront/packages/checkout/src/components/PaymentSummary.tsx',
  },
  { label: 'Fits, stays whole', truncate: 'end', lines: 1, text: 'Notes.md' },
] as const

export default function TruncatedTextExample() {
  return (
    <Tooltip.Provider>
      <div className="truncated-text-stack">
        <label className="truncated-text-wide">
          Box width
          <select className="truncated-text-toggle">
            <option value="box-narrow">Narrow</option>
            <option value="box-wide">Wide</option>
          </select>
        </label>
        {ITEMS.map((item) => (
          <div key={item.label}>
            <span className="truncated-text-caption">{item.label}</span>
            <div className="truncated-text-box">
              <TruncatedText.Root truncate={item.truncate} lines={item.lines} {...play('Root', item === ITEMS[0])}>
                <TruncatedText.Text className="truncated-text-line" {...play('Text', item === ITEMS[0])}>
                  {item.text}
                </TruncatedText.Text>
                <TruncatedText.Portal {...play('Portal', item === ITEMS[0])}>
                  <TruncatedText.Positioner sideOffset={8} {...play('Positioner', item === ITEMS[0])}>
                    <TruncatedText.Popup className="truncated-text-popup" {...play('Popup', item === ITEMS[0])}>
                      <TruncatedText.Arrow className="truncated-text-arrow" {...play('Arrow', item === ITEMS[0])} />
                      {item.text}
                    </TruncatedText.Popup>
                  </TruncatedText.Positioner>
                </TruncatedText.Portal>
              </TruncatedText.Root>
            </div>
          </div>
        ))}
      </div>
    </Tooltip.Provider>
  )
}
