import { afterEach, it } from 'vitest'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '../../react/sheet.tsx'
import { cleanup, render } from '../react/render.tsx'
import { expectScrollable } from './scroll.ts'

afterEach(cleanup)

it.each(['right', 'bottom'] as const)('allows scrolling through a tall %s sheet', async (side) => {
  await render(
    <Sheet defaultOpen>
      <SheetContent side={side} showCloseButton={false}>
        <SheetTitle>Activity</SheetTitle>
        <p>{'An update was posted. '.repeat(500)}</p>
        <SheetClose>Done</SheetClose>
      </SheetContent>
    </Sheet>,
  )
  expectScrollable('sheet')
})
