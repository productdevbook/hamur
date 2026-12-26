import { afterEach, expect, it } from 'vitest'
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '../../react/popover.tsx'
import { slot } from '../react/parts.tsx'
import { cleanup, render } from '../react/render.tsx'
import { expectScrollable } from './scroll.ts'

afterEach(cleanup)

it('keeps the close button reachable after a long message', async () => {
  await render(
    <Popover defaultOpen>
      <PopoverTrigger>Details</PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Changes</PopoverTitle>
        <p>{'Review this change. '.repeat(400)}</p>
        <PopoverClose>Done</PopoverClose>
      </PopoverContent>
    </Popover>,
  )
  await expect.poll(() => slot('popover-content')?.getAttribute('data-side')).toBeTruthy()
  expectScrollable('popover')
})
