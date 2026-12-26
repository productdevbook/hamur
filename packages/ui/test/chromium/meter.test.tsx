import { it } from 'vitest'
import { Meter } from '../../react/meter.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it('shows the measured level against its track in forced colors', async () => {
  await render(<Meter value={45} aria-label="Disk usage" />)
  expectVisibleFill(slot('meter-indicator')!, slot('meter-track')!)
})
