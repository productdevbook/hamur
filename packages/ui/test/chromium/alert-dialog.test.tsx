import { afterEach, it } from 'vitest'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '../../react/alert-dialog.tsx'
import { cleanup, render } from '../react/render.tsx'
import { expectScrollable } from './scroll.ts'

afterEach(cleanup)

it('allows scrolling to the choices after a long warning', async () => {
  await render(
    <AlertDialog defaultOpen>
      <AlertDialogContent>
        <AlertDialogTitle>Delete these files?</AlertDialogTitle>
        <AlertDialogDescription>{'Report.pdf '.repeat(800)}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  )
  expectScrollable('alert-dialog')
})
