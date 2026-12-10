import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { ScrollArea } from '../../src/scroll-area'
import { flush, render, screen } from './helpers'

/**
 * Translated from `ScrollAreaViewport.test.tsx` and `ScrollAreaThumb.test.tsx`: each unmounts a
 * part from inside a user callback with `ReactDOM.flushSync`, which renders before the event
 * returns. Vue renders in a microtask, so the callback sets the state and the test flushes before
 * it reads the DOM; the assertions are upstream's.
 */
describe('<ScrollArea />', () => {
  describe('<ScrollArea.Viewport />', () => {
    it('handles a user scroll callback unmounting the viewport', async () => {
      const App = defineComponent({
        setup() {
          const mounted = ref(true)
          return () =>
            h(ScrollArea.Root, null, () =>
              mounted.value
                ? h(ScrollArea.Viewport, {
                    'data-testid': 'viewport',
                    onScroll: () => {
                      mounted.value = false
                    },
                  })
                : null,
            )
        },
      })
      await render(() => h(App))

      expect(() => domFireEvent.scroll(screen.getByTestId('viewport'))).not.toThrow()
      await flush()
      expect(screen.queryByTestId('viewport')).toBe(null)
    })
  })

  describe('<ScrollArea.Thumb />', () => {
    it('handles the viewport unmounting from a user pointer-up callback', async () => {
      const App = defineComponent({
        setup() {
          const mounted = ref(true)
          return () =>
            h(ScrollArea.Root, null, () => [
              mounted.value
                ? h(ScrollArea.Viewport, {
                    'data-testid': 'viewport',
                    style: { scrollSnapType: 'y mandatory' },
                  })
                : null,
              h(ScrollArea.Scrollbar, { keepMounted: true }, () =>
                h(ScrollArea.Thumb, {
                  'data-testid': 'thumb',
                  onPointerUp: () => {
                    mounted.value = false
                  },
                }),
              ),
            ])
        },
      })
      await render(() => h(App))

      const viewport = screen.getByTestId('viewport')
      const thumb = screen.getByTestId('thumb')
      Object.defineProperties(thumb, {
        setPointerCapture: {
          configurable: true,
          value: () => {},
        },
        hasPointerCapture: {
          configurable: true,
          value: () => false,
        },
      })

      domFireEvent.pointerDown(thumb, { button: 0, clientY: 0, pointerId: 1 })
      expect(viewport.style.scrollSnapType).toBe('none')

      expect(() => domFireEvent.pointerUp(thumb, { pointerId: 1 })).not.toThrow()
      await flush()
      expect(screen.queryByTestId('viewport')).toBe(null)
    })
  })
})
