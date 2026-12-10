/**
 * Upstream Slider tests the neutral run cannot execute (listed in `neutral/divergences.ts`), by
 * hand, with the same assertions.
 */
import { Component, createComponent, provideZonelessChangeDetection, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { platform } from '@hamur/ui-utils/platform'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Slider } from '../src/slider'
import { fireEvent, flush, isJSDOM, render, screen, track } from './helpers'

/** Mounts a component with its host element inside a shadow root. */
async function renderInto<T>(component: Type<T>, host: HTMLElement) {
  const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
  const ref = createComponent(component, { environmentInjector: app.injector, hostElement: host })
  app.attachView(ref.hostView)
  track(app, () => {
    ref.destroy()
    app.destroy()
  })
  await flush()
  return { user: userEvent.setup(), unmount: () => ref.destroy() }
}

describe('Slider, upstream tests translated by hand', () => {
  describe('<Slider.Label />', () => {
    it('focuses the thumb in its shadow root when the outer document has a matching ID', async () => {
      const host = document.createElement('div')
      const shadowRoot = host.attachShadow({ mode: 'open' })
      const container = document.createElement('div')
      shadowRoot.appendChild(container)
      document.body.appendChild(host)
      const unrelatedControl = document.createElement('input')
      unrelatedControl.setAttribute('aria-label', 'Unrelated control')
      document.body.appendChild(unrelatedControl)

      @Component({
        imports: [Field, Slider],
        template: `
          <div hamurFieldRoot>
            <div hamurSliderRoot [defaultValue]="50">
              <div hamurSliderLabel>Volume</div>
              <div hamurSliderControl><div hamurSliderThumb></div></div>
            </div>
          </div>
        `,
      })
      class Host {}

      try {
        const { user, unmount } = await renderInto(Host, container)

        try {
          const thumb = within(container).getByRole('slider', { name: 'Volume' })
          expect(thumb.id).not.toBe('')
          unrelatedControl.id = thumb.id

          await user.click(within(container).getByText('Volume'))

          expect(shadowRoot.activeElement).toBe(thumb)
          expect(unrelatedControl).not.toHaveFocus()
        } finally {
          unmount()
        }
      } finally {
        host.remove()
        unrelatedControl.remove()
      }
    })

    it('focuses a thumb in the light DOM from a label in a shadow root', async () => {
      const host = document.createElement('div')
      const shadowRoot = host.attachShadow({ mode: 'open' })
      const container = document.createElement('div')
      shadowRoot.appendChild(container)
      document.body.appendChild(host)

      @Component({
        imports: [Field, Slider],
        template: `
          <div hamurFieldRoot>
            <div hamurSliderRoot [defaultValue]="50">
              <div hamurSliderLabel data-testid="label">Volume</div>
              <div hamurSliderControl>
                <input aria-label="Unrelated range" type="range" />
                <div hamurSliderThumb></div>
              </div>
            </div>
          </div>
        `,
      })
      class LightHost {}

      try {
        const { user, unmount } = await render(LightHost)
        // The label is portaled into the shadow root.
        container.append(screen.getByTestId('label'))

        try {
          await user.click(within(container).getByText('Volume'))

          expect(screen.getAllByRole('slider')[1]).toHaveFocus()
        } finally {
          unmount()
        }
      } finally {
        host.remove()
      }
    })
  })

  describe('Chromium only', () => {
    it.skipIf(isJSDOM || platform.engine.webkit)(
      'should not respond to drag events after becoming disabled',
      async () => {
        @Component({
          imports: [Slider],
          template: `
            <div hamurSliderRoot [defaultValue]="0" [disabled]="disabled()">
              <div hamurSliderControl data-testid="control"><div hamurSliderThumb></div></div>
            </div>
          `,
        })
        class Host {
          disabled = signal(false)
        }
        const { component, flush: flushApp } = await render(Host)
        const sliderControl = screen.getByTestId('control')
        vi.spyOn(sliderControl, 'getBoundingClientRect').mockImplementation(
          () => new DOMRect(0, 0, 100, 10),
        )
        const touches = (clientX: number) => ({
          changedTouches: [
            new Touch({ identifier: 1, target: document.body, clientX, clientY: 0 }),
          ],
        })
        await fireEvent.touchStart(sliderControl, touches(21))

        const thumb = screen.getByRole('slider')
        expect(thumb).toHaveAttribute('aria-valuenow', '21')
        expect(thumb).toHaveFocus()

        component.disabled.set(true)
        await flushApp()
        expect(thumb).not.toHaveFocus()

        await fireEvent.touchMove(sliderControl, touches(30))

        expect(thumb).toHaveAttribute('aria-valuenow', '21')
      },
    )

    it.skipIf(isJSDOM || platform.engine.webkit)(
      'hides the thumb when min and max become equal',
      async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        try {
          @Component({
            imports: [Slider],
            template: `
              <div
                hamurSliderRoot
                [value]="0"
                [min]="0"
                [max]="max()"
                thumbAlignment="edge"
                style="width: 200px"
              >
                <div hamurSliderControl style="position: relative; width: 100%; height: 10px">
                  <div hamurSliderTrack style="position: relative; width: 100%; height: 10px">
                    <div
                      hamurSliderThumb
                      data-testid="thumb"
                      style="width: 40px; height: 10px"
                    ></div>
                  </div>
                </div>
              </div>
            `,
          })
          class Host {
            max = signal(100)
          }
          const { component, flush: flushApp } = await render(Host)
          const thumb = screen.getByTestId('thumb')
          await vi.waitFor(() => expect(thumb.style.visibility).toBe(''))

          component.max.set(0)
          await flushApp()
          expect(warn).toHaveBeenCalledWith(
            expect.stringContaining('Base UI: Slider `max` must be greater than `min`.'),
          )

          await vi.waitFor(() => expect(thumb.style.visibility).toBe('hidden'))
        } finally {
          warn.mockRestore()
        }
      },
    )
  })
})
