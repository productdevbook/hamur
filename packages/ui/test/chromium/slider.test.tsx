import { it } from 'vitest'
import { Slider } from '../../react/slider.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it('shows the selected interval on the slider in forced colors', async () => {
  await render(<Slider defaultValue={[25, 75]} getAriaLabel={(i) => (i ? 'Maximum' : 'Minimum')} />)
  expectVisibleFill(slot('slider-range')!, slot('slider-track')!)
})
