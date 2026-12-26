import { afterEach, it } from 'vitest'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerSwipeArea,
  DrawerTitle,
} from '../../react/drawer.tsx'
import { cleanup, render } from '../react/render.tsx'
import { expectScrollable } from './scroll.ts'

afterEach(cleanup)

it('lets the user scroll to the footer of a tall drawer', async () => {
  await render(
    <Drawer defaultOpen>
      <DrawerSwipeArea />
      <DrawerContent>
        <DrawerTitle>History</DrawerTitle>
        <p>{'Saved an update. '.repeat(1000)}</p>
        <DrawerFooter>
          <DrawerClose>Done</DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>,
  )
  expectScrollable('drawer')
})
