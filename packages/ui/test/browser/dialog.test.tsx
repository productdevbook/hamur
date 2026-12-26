import { afterEach, it } from 'vitest'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../react/dialog.tsx'
import { cleanup, render } from '../react/render.tsx'
import { expectScrollable } from './scroll.ts'

afterEach(cleanup)

it('keeps the start and end of a long dialog reachable', async () => {
  await render(
    <Dialog defaultOpen>
      <DialogContent showCloseButton={false}>
        <DialogTitle>License</DialogTitle>
        <p>{'Terms of use. '.repeat(500)}</p>
        <DialogClose>Done</DialogClose>
      </DialogContent>
    </Dialog>,
  )
  expectScrollable('dialog')
})
