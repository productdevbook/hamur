import { expect, it } from 'vitest'
import { ScrollArea } from '../../react/scroll-area.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import { expectVisibleFill } from './forced-colors.ts'

it('keeps the scroll thumb visible on the page in forced colors', async () => {
  await render(
    <ScrollArea style={{ height: 100, width: 240 }}>
      <div style={{ height: 400 }}>History</div>
    </ScrollArea>,
  )
  await expect.poll(() => slot('scroll-area-thumb')).toBeTruthy()
  expectVisibleFill(slot('scroll-area-thumb')!, document.body)
})
