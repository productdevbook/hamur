import { afterEach, expect, it } from 'vitest'
import {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
} from '../../react/swipe-actions.tsx'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('covers the end tray with an opaque row and forwards trigger clicks', async () => {
  await render(
    <SwipeActions>
      <SwipeActionsActions side="end">
        <SwipeActionsAction>Archive</SwipeActionsAction>
      </SwipeActionsActions>
      <SwipeActionsContent>
        <SwipeActionsTrigger side="end">Actions</SwipeActionsTrigger>
      </SwipeActionsContent>
    </SwipeActions>,
  )
  expect(slot('swipe-actions-content')!.classList.contains('bg-background')).toBe(true)
  expect(slot('swipe-actions-actions')!.dataset.side).toBe('end')
  await interact(() => slot('swipe-actions-trigger')!.click())
  expect(slot('swipe-actions')!.dataset.open).toBe('end')
})
