import { afterEach, expect, it } from 'vitest'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxValue,
} from '../../react/combobox.tsx'
import { slot } from '../react/parts.tsx'
import { cleanup, render } from '../react/render.tsx'

afterEach(cleanup)

it('keeps the remove button inside a narrow field for long email addresses', async () => {
  const recipients = ['averylongrecipientname@example.com']
  await render(
    <div style={{ width: 180 }}>
      <Combobox multiple items={recipients} defaultValue={recipients}>
        <ComboboxChips>
          <ComboboxValue>
            {(values: string[]) =>
              values.map((value) => <ComboboxChip key={value}>{value}</ComboboxChip>)
            }
          </ComboboxValue>
          <ComboboxChipsInput aria-label="Recipients" />
        </ComboboxChips>
      </Combobox>
    </div>,
  )
  const chips = slot('combobox-chips')!
  const remove = slot('combobox-chip-remove')!
  const bounds = chips.getBoundingClientRect()
  expect(remove.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right)
  expect(chips.scrollWidth).toBeLessThanOrEqual(chips.clientWidth)
})
