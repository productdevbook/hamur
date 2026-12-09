/**
 * Translation of the tests of `useToastManager.test.tsx` that the neutral run cannot execute.
 *
 * The four promise tests resolve their promise in the click handler (`res('...')` in the
 * executor) and then expect the `loading` state to be rendered. React renders the handler's
 * update before the promise's `then` runs; Vue renders in a microtask, after it, so the loading
 * state is never in the DOM. Here the promise is resolved by hand at the point where React's
 * microtask flush would run it (after the clock tick that upstream awaits), so the timeline of the
 * assertions and of the timers is upstream's. `closes all toasts` adds the toasts in a `forEach`
 * callback, where the loader cannot await the click. Assertions are upstream's.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createEvent } from '@testing-library/dom'
import { Toast } from '../../src/toast'
import type { ToastManagerPromiseOptions } from '../../src/toast'
import { fireEvent, flush, render, screen } from './helpers'

afterEach(() => {
  vi.useRealTimers()
})

// The shared renderer waits on a real timer, so fake timers are installed after mounting (the
// analogue of `createRenderer().clock.withFakeTimers()`).
async function renderFakeTimers(factory: () => any) {
  const result = await render(factory)
  vi.useFakeTimers()
  return result
}

/** `fireEvent.click` of @testing-library/react: create the event, dispatch, flush. */
const click = (element: Element) => fireEvent(element, createEvent.click(element))

async function tick(ms: number) {
  vi.advanceTimersByTime(ms)
  await flush()
}

const CustomList = defineComponent({
  setup() {
    const manager = Toast.useToastManager()
    return () =>
      manager.toasts.map((t) =>
        h(Toast.Root, { key: t.id, toast: t, 'data-testid': 'root' }, () => [
          h(Toast.Title, { 'data-testid': 'title' }, () => t.title as string),
          h(Toast.Description, { 'data-testid': 'description' }, () => t.description as string),
          h(Toast.Close, { 'aria-label': 'close-press' }),
          h('span', t.type),
        ]),
      )
  },
})

function app(AddButton: ReturnType<typeof defineComponent>) {
  return () =>
    h(Toast.Provider, null, () => [h(Toast.Viewport, null, () => h(CustomList)), h(AddButton)])
}

/** A promise button; `settle` is called to resolve or reject the promise. */
function promiseButton(options: ToastManagerPromiseOptions<any, any>, reject = false) {
  const settle: { current: (value: unknown) => void } = { current: () => {} }
  const AddButton = defineComponent({
    setup() {
      const { promise } = Toast.useToastManager()
      return () =>
        h(
          'button',
          {
            onClick: () =>
              promise(
                new Promise((res, rej) => {
                  settle.current = (value) => (reject ? rej(value) : res(value))
                }),
                options,
              ).catch(() => {
                // Explicitly catch rejection to prevent test failure
              }),
          },
          'add',
        )
    },
  })
  return { AddButton, settle }
}

describe('useToast', () => {
  describe('promise', () => {
    it('passes data when success is a function', async () => {
      const { AddButton, settle } = promiseButton({
        loading: 'loading',
        success: (data) => `${data}`,
        error: 'error',
      })

      await renderFakeTimers(app(AddButton))

      const button = screen.getByRole('button', { name: 'add' })
      await click(button)

      expect(screen.getByTestId('description')).toHaveTextContent('loading')

      vi.advanceTimersByTime(1000)
      settle.current('test success')
      await flush()

      expect(screen.getByTestId('description')).toHaveTextContent('test success')
    })

    it('accepts a function that returns full options for the success state', async () => {
      const { AddButton, settle } = promiseButton({
        loading: 'loading',
        success: (data) => ({
          title: `saved ${data}`,
          description: 'done',
          timeout: 2000,
        }),
        error: 'error',
      })

      await renderFakeTimers(app(AddButton))

      await click(screen.getByRole('button', { name: 'add' }))

      vi.advanceTimersByTime(1000)
      settle.current('everything')
      await flush()

      expect(screen.getByTestId('title')).toHaveTextContent('saved everything')
      expect(screen.getByTestId('description')).toHaveTextContent('done')

      // The `timeout` from the resolved options object is honored too.
      await tick(1999)
      expect(screen.queryByTestId('root')).not.toBe(null)

      await tick(2)
      expect(screen.queryByTestId('root')).toBe(null)
    })

    it('passes data when error is a function', async () => {
      const { AddButton, settle } = promiseButton(
        {
          loading: 'loading',
          success: 'success',
          error: (error: Error) => `${error.message}`,
        },
        true,
      )

      await renderFakeTimers(app(AddButton))

      const button = screen.getByRole('button', { name: 'add' })
      await click(button)

      expect(screen.getByTestId('description')).toHaveTextContent('loading')

      vi.advanceTimersByTime(1000)
      settle.current(new Error('test error'))
      await flush()

      expect(screen.getByTestId('description')).toHaveTextContent('test error')
    })

    it('supports custom options', async () => {
      const { AddButton, settle } = promiseButton({
        loading: {
          title: 'loading title',
          description: 'loading description',
        },
        success: 'success',
        error: 'error',
      })

      await renderFakeTimers(app(AddButton))

      const button = screen.getByRole('button', { name: 'add' })
      await click(button)

      expect(screen.getByTestId('title')).toHaveTextContent('loading title')
      expect(screen.getByTestId('description')).toHaveTextContent('loading description')

      settle.current('success')
      await flush()
    })
  })

  describe('close', () => {
    it('closes all toasts', async () => {
      const AddButton = defineComponent({
        setup() {
          const { add, close } = Toast.useToastManager()
          return () => [
            h('button', { onClick: () => add({ title: 'test' }) }, 'add'),
            h('button', { onClick: () => close() }, 'close'),
          ]
        },
      })

      await renderFakeTimers(app(AddButton))

      const addButton = screen.getByRole('button', { name: 'add' })
      for (let i = 0; i < 5; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await click(addButton)
      }

      expect(screen.getAllByTestId('root')).toHaveLength(5)

      const closeButton = screen.getByRole('button', { name: 'close' })
      await click(closeButton)

      expect(screen.queryByTestId('root')).toBe(null)
    })
  })
})
