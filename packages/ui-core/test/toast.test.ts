import { describe, expect, it, vi } from 'vitest'
import {
  applyLimited,
  applyToastDamping,
  createToastManagerCore,
  createToastMetadata,
  createToastSelectors,
  resolvePromiseOptions,
  ToastSwipeTracker,
} from '../src/toast'
import type { ToastLike, ToastState } from '../src/toast'

function toast(id: string, extra: Partial<ToastLike> = {}): ToastLike {
  return { id, updateKey: 0, ...extra }
}

describe('toast', () => {
  describe('createToastMetadata', () => {
    it('numbers the toasts and stacks their offsets', () => {
      const metadata = createToastMetadata([
        toast('a', { height: 40 }),
        toast('b', { height: 30 }),
        toast('c'),
      ])
      expect([...metadata.values()].map((m) => [m.domIndex, m.visibleIndex, m.offsetY])).toEqual([
        [0, 0, 0],
        [1, 1, 40],
        [2, 2, 70],
      ])
    })

    it('gives an ending toast no visible index and does not count it', () => {
      const metadata = createToastMetadata([
        toast('a', { transitionStatus: 'ending', height: 10 }),
        toast('b'),
      ])
      expect(metadata.get('a')?.visibleIndex).toBe(-1)
      expect(metadata.get('b')?.visibleIndex).toBe(0)
      expect(metadata.get('b')?.offsetY).toBe(10)
    })
  })

  describe('applyLimited', () => {
    it('limits the active toasts beyond the limit, newest first', () => {
      const result = applyLimited([toast('a'), toast('b'), toast('c')], 2)
      expect(result.map((t) => t.limited)).toEqual([false, false, true])
    })

    it('skips ending toasts when counting', () => {
      const result = applyLimited(
        [toast('a'), toast('b', { transitionStatus: 'ending' }), toast('c')],
        2,
      )
      expect(result.map((t) => t.limited)).toEqual([false, undefined, false])
    })

    it('keeps the reference of a toast whose flag did not change', () => {
      const first = toast('a', { limited: false })
      const result = applyLimited([first, toast('b')], 5)
      expect(result[0]).toBe(first)
    })

    it('limits everything at a limit of 0', () => {
      expect(applyLimited([toast('a')], 0)[0].limited).toBe(true)
    })
  })

  describe('selectors', () => {
    const selectors = createToastSelectors<ToastLike>()
    const toasts = [toast('a'), toast('b')]
    const state: ToastState = {
      toasts,
      toastMetadata: createToastMetadata(toasts),
      hovering: false,
      focused: false,
      timeout: 5000,
      limit: 3,
      isWindowFocused: true,
      viewport: null,
      prevFocusElement: null,
    }

    it('reads a toast by id with fallbacks for an unknown one', () => {
      expect(selectors.toast(state, 'b')).toBe(toasts[1])
      expect(selectors.toastIndex(state, 'b')).toBe(1)
      expect(selectors.toastIndex(state, 'x')).toBe(-1)
      expect(selectors.toastVisibleIndex(state, 'x')).toBe(-1)
      expect(selectors.toastOffsetY(state, 'x')).toBe(0)
    })

    it('expands on hover or focus, and pauses also while the window is out of focus', () => {
      expect(selectors.expanded(state)).toBe(false)
      expect(selectors.expanded({ ...state, hovering: true })).toBe(true)
      expect(selectors.expanded({ ...state, focused: true })).toBe(true)
      expect(selectors.expandedOrOutOfFocus({ ...state, isWindowFocused: false })).toBe(true)
      expect(selectors.expanded({ ...state, isWindowFocused: false })).toBe(false)
    })
  })

  describe('resolvePromiseOptions', () => {
    it('turns a string into a description', () => {
      expect(resolvePromiseOptions('Saving')).toEqual({ description: 'Saving' })
    })

    it('passes options through', () => {
      const options = { title: 'Done' }
      expect(resolvePromiseOptions(options)).toBe(options)
    })

    it('calls a function with the result and accepts a string from it', () => {
      expect(resolvePromiseOptions((value: number) => `got ${value}`, 3)).toEqual({
        description: 'got 3',
      })
      expect(resolvePromiseOptions((value: number) => ({ title: `${value}` }), 3)).toEqual({
        title: '3',
      })
    })
  })

  describe('createToastManagerCore', () => {
    it('forwards each call to the subscribed listener', () => {
      const manager = createToastManagerCore(() => 'generated')
      const listener = vi.fn()
      const unsubscribe = manager[' subscribe'](listener)

      expect(manager.add({ title: 'a' } as any)).toBe('generated')
      expect(listener).toHaveBeenLastCalledWith({
        action: 'add',
        options: { title: 'a', id: 'generated', transitionStatus: 'starting' },
      })

      expect(manager.add({ id: 'own' })).toBe('own')

      manager.close('own')
      expect(listener).toHaveBeenLastCalledWith({ action: 'close', options: { id: 'own' } })

      manager.update('own', { title: 'b' })
      expect(listener).toHaveBeenLastCalledWith({
        action: 'update',
        options: { id: 'own', updates: { title: 'b' } },
      })

      unsubscribe()
      listener.mockClear()
      manager.close()
      expect(listener).not.toHaveBeenCalled()
    })

    it('returns the promise the provider hands back', async () => {
      const manager = createToastManagerCore(() => 'id')
      const handled = Promise.resolve('handled')
      manager[' subscribe']((event) => {
        event.options.setPromise(handled)
      })

      expect(manager.promise(Promise.resolve('raw'), {})).toBe(handled)
    })
  })

  describe('applyToastDamping', () => {
    it('keeps the swipeable directions and damps the others', () => {
      expect(applyToastDamping(100, 0, ['right'])).toEqual({ x: 100, y: 0 })
      expect(applyToastDamping(-100, 0, ['right'])).toEqual({ x: -(100 ** 0.5), y: 0 })
      expect(applyToastDamping(0, 100, ['right'])).toEqual({ x: 0, y: 100 ** 0.5 })
    })
  })

  describe('ToastSwipeTracker', () => {
    function sample(clientX: number, clientY: number, movementX = 0, movementY = 0) {
      return { clientX, clientY, movementX, movementY }
    }

    it('dismisses a drag past the threshold in a swipeable direction', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      tracker.move(sample(0, 0), ['down'])
      const moved = tracker.move(sample(0, 60, 0, 60), ['down'])
      expect(moved.swipeDirection).toBe('down')
      expect(moved.dragOffset).toEqual({ x: 0, y: 60 })
      expect(tracker.end(['down'], false)).toEqual({ type: 'dismiss', direction: 'down' })
    })

    it('settles a short drag and restores the initial offset', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 5, y: 7, scale: 1 })
      tracker.move(sample(0, 0), ['down'])
      tracker.move(sample(0, 20, 0, 20), ['down'])
      expect(tracker.end(['down'], false)).toEqual({ type: 'settle' })
      expect(tracker.dragOffset).toEqual({ x: 5, y: 7 })
    })

    it('measures the first move from its own position', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      // A first move that already sits 30px away is the new origin, not a 30px drag.
      const moved = tracker.move(sample(0, 30, 0, 30), ['down'])
      expect(moved.dragOffset).toEqual({ x: 0, y: 0 })
    })

    it('cancels on a pointer cancel and on a change of mind', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      tracker.move(sample(0, 0), ['down'])
      tracker.move(sample(0, 30, 0, 30), ['down'])
      expect(tracker.end(['down'], true)).toEqual({ type: 'cancel' })

      const second = new ToastSwipeTracker()
      second.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      second.move(sample(0, 0), ['down'])
      second.move(sample(0, 30, 0, 30), ['down'])
      // Back by 10px or more from the furthest point, under the threshold: a change of mind.
      second.move(sample(0, 15, 0, -15), ['down'])
      expect(second.cancelled).toBe(true)
      expect(second.end(['down'], false)).toEqual({ type: 'cancel' })
    })

    it('does not treat a reversal as a change of mind when both ways are swipeable', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      tracker.move(sample(0, 0), ['up', 'down'])
      tracker.move(sample(0, 30, 0, 30), ['up', 'down'])
      tracker.move(sample(0, 15, 0, -15), ['up', 'down'])
      expect(tracker.cancelled).toBe(false)
    })

    it('locks to the dominant axis when both axes are swipeable', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      tracker.move(sample(0, 0), ['down', 'right'])
      const moved = tracker.move(sample(30, 10, 30, 10), ['down', 'right'])
      expect(moved.swipeDirection).toBe('right')
      expect(moved.dragOffset).toEqual({ x: 30, y: 0 })
    })

    it('ignores a direction that cannot be swiped', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
      tracker.move(sample(0, 0), ['down'])
      const moved = tracker.move(sample(40, 0, 40, 0), ['down'])
      expect(moved.swipeDirection).toBe(undefined)
    })

    it('forgets the gesture on reset', () => {
      const tracker = new ToastSwipeTracker()
      tracker.start({ x: 0, y: 0 }, { x: 3, y: 4, scale: 2 })
      tracker.move(sample(0, 0), ['down'])
      tracker.move(sample(0, 50, 0, 50), ['down'])
      tracker.reset()
      expect(tracker.intendedDirection).toBe(undefined)
      expect(tracker.dragOffset).toEqual({ x: 0, y: 0 })
      expect(tracker.initialTransform).toEqual({ x: 0, y: 0, scale: 1 })
    })
  })
})
