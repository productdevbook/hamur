import { it } from 'vitest'
import { Switch } from '../../react/switch.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it.each([true, false])('shows the thumb in forced colors when checked is %s', async (checked) => {
  await render(<Switch defaultChecked={checked} aria-label="Notifications" />)
  expectVisibleFill(slot('switch-thumb')!, slot('switch')!)
})
