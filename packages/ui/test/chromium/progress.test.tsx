import { it } from 'vitest'
import { Progress } from '../../react/progress.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it('shows upload progress against its track in forced colors', async () => {
  await render(<Progress value={45} aria-label="Upload" />)
  expectVisibleFill(slot('progress-indicator')!, slot('progress-track')!)
})
