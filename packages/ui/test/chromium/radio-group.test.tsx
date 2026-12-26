import { it } from 'vitest'
import { RadioGroup, RadioGroupItem } from '../../react/radio-group.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it('shows the selected radio dot in forced colors', async () => {
  await render(
    <RadioGroup defaultValue="large">
      <RadioGroupItem value="large" aria-label="Large" />
    </RadioGroup>,
  )
  const dot = slot('radio-group-indicator')!.firstElementChild!
  expectVisibleFill(dot, slot('radio-group-item')!)
})
