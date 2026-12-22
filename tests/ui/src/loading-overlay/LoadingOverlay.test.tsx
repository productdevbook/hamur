import * as React from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent } from '@mui/internal-test-utils'
import { frames, settle, tick } from '../neutral/timing'
import {
  InDialog,
  Incomplete,
  LoadingOverlay,
  Nested,
  Scene,
  Toggled,
  animate,
  blocked,
  byTestId,
  city,
  content,
  gone,
  overlay,
  ported,
  root,
  spoken,
  status,
  street,
  useOverlayClock,
} from './fixtures'

/**
 * The behavior tests of LoadingOverlay. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 */

const focus = async (element: HTMLElement) => {
  await act(async () => {
    element.focus()
  })
}

// A custom element takes no `render` prop and no function as `className`.
const customElementParts = customElements.get('hamur-loading-overlay') != null

describe.skipIf(!ported)('<LoadingOverlay />', () => {
  const renderer = createRenderer()
  const { renderToString } = renderer
  /** `setProps` here adds to the props given before, not only to the ones first rendered. */
  const render = async (...args: Parameters<typeof renderer.render>) => {
    const result = await renderer.render(...args)
    let current = {}
    const setProps = (next: object) => result.setProps((current = { ...current, ...next }))
    return { ...result, setProps }
  }

  describe('on a clock', () => {
    useOverlayClock()

    /** Starts a load and waits until it is blocked. */
    const block = async (setProps: (props: object) => Promise<void>) => {
      await setProps({ loading: true })
      await tick(210)
      expect(blocked()).toBe(true)
    }
    /** Ends a load that has lasted the minimum duration. */
    const release = async (setProps: (props: object) => Promise<void>) => {
      await tick(500)
      await setProps({ loading: false })
      await settle()
      expect(blocked()).toBe(false)
    }

    describe('markup', () => {
      it('renders three divs and a status region as the last child of the Root', async () => {
        await render(<Scene rootProps={{ delay: 0 }} loading />)
        await tick(20)

        expect(root().tagName).toBe(root().localName.includes('-') ? root().tagName : 'DIV')
        expect(root().lastElementChild).toBe(status())
        expect(status()).toHaveAttribute('aria-live', 'polite')
        expect(status()).toHaveAttribute('aria-atomic', 'true')
        expect((status() as HTMLElement).style.position).toBe('fixed')
        expect(content().parentElement).toBe(root())
        expect(overlay()!.parentElement).toBe(root())
      })

      it('renders the status region empty, and no Overlay, while idle', async () => {
        await render(<Scene />)

        expect(status().textContent).toBe('')
        expect(gone()).toBe(true)
        for (const element of [root(), content()]) {
          expect(element).not.toHaveAttribute('data-loading')
          expect(element).not.toHaveAttribute('data-visible')
          expect(element).not.toHaveAttribute('inert')
          expect(element).not.toHaveAttribute('aria-busy')
        }
        expect(root()).not.toHaveAttribute('tabindex')
      })

      it('writes the attributes of each part while blocked', async () => {
        await render(<Scene loading rootProps={{ delay: 0 }} />)
        await tick(20)

        for (const element of [root(), content()]) {
          expect(element).toHaveAttribute('data-loading', '')
          expect(element).toHaveAttribute('data-visible', '')
        }
        expect(content()).toHaveAttribute('aria-busy', 'true')
        expect(content()).toHaveAttribute('inert')
        expect(root()).not.toHaveAttribute('aria-busy')
        expect(root()).not.toHaveAttribute('inert')
        expect(overlay()).toHaveAttribute('data-open', '')
        expect(overlay()).not.toHaveAttribute('data-closed')
        expect(overlay()).not.toHaveAttribute('inert')
        expect(overlay()).not.toHaveAttribute('hidden')
      })

      it.skipIf(customElementParts)('hands each part its state', async () => {
        const name = (state: Record<string, unknown>) =>
          [state.loading, state.visible, state.transitionStatus].join('-')
        const { setProps } = await render(
          <Scene
            rootProps={{ delay: 0, className: name }}
            contentProps={{ className: name }}
            overlayProps={{ className: name, keepMounted: true }}
          />,
        )
        await tick(20)
        expect(root()).toHaveAttribute('class', 'false-false-')

        await setProps({ loading: true })
        await settle()

        expect(root()).toHaveAttribute('class', 'true-true-')
        expect(content()).toHaveAttribute('class', 'true-true-')
        expect(overlay()).toHaveAttribute('class', 'true-true-starting')
      })

      it.skipIf(customElementParts)(
        'keeps the attributes when a part is rendered through render',
        async () => {
          await render(
            <Scene
              loading
              rootProps={{ delay: 0, render: <section /> }}
              contentProps={{ render: <article /> }}
            />,
          )
          await tick(20)

          expect(root().tagName).toBe('SECTION')
          expect(content().tagName).toBe('ARTICLE')
          expect(content()).toHaveAttribute('inert')
          expect(content()).toHaveAttribute('aria-busy', 'true')
          expect(root()).toHaveAttribute('data-visible', '')
          expect(root().lastElementChild).toBe(status())
        },
      )
    })

    describe('the time', () => {
      it('shows nothing for a load shorter than the delay', async () => {
        const onBlockedChange = vi.fn()
        const { setProps } = await render(<Scene rootProps={{ onBlockedChange }} />)
        await focus(street())

        await setProps({ loading: true })
        await tick(150)
        expect(content()).toHaveAttribute('aria-busy', 'true')
        expect(root()).toHaveAttribute('data-loading', '')
        expect(root()).not.toHaveAttribute('data-visible')
        await setProps({ loading: false })
        await tick(5000)

        expect(content()).not.toHaveAttribute('aria-busy')
        expect(blocked()).toBe(false)
        expect(gone()).toBe(true)
        expect(spoken()).toBe('')
        expect(document.activeElement).toBe(street())
        expect(onBlockedChange).not.toHaveBeenCalled()
      })

      it('blocks the Content alone once the delay of 200 ms has passed', async () => {
        const { setProps } = await render(<Scene />)

        await setProps({ loading: true })
        await tick(199)
        expect(blocked()).toBe(false)
        expect(gone()).toBe(true)
        await tick(1)

        expect(blocked()).toBe(true)
        expect(gone()).toBe(false)
        expect(overlay()!.closest('[inert]')).toBeNull()
        expect(status().closest('[inert],[aria-busy]')).toBeNull()
        expect(spoken()).toBe('Loading')
      })

      it('waits for the delay when it mounts loading', async () => {
        await render(<Scene loading />)
        await tick(150)
        expect(blocked()).toBe(false)
        await tick(60)

        expect(blocked()).toBe(true)
      })

      it('blocks at once with a delay of 0', async () => {
        const { setProps } = await render(<Scene rootProps={{ delay: 0 }} />)

        await setProps({ loading: true })
        await settle()

        expect(blocked()).toBe(true)
        expect(gone()).toBe(false)
      })

      it('stays for the minimum duration of 500 ms, no longer busy', async () => {
        const { setProps } = await render(<Scene />)
        await setProps({ loading: true })
        await tick(200)
        await tick(100)
        await setProps({ loading: false })

        expect(content()).not.toHaveAttribute('aria-busy')
        expect(root()).not.toHaveAttribute('data-loading')
        await tick(399)
        expect(blocked()).toBe(true)
        expect(root()).toHaveAttribute('data-visible', '')
        await tick(1)
        expect(blocked()).toBe(false)
        await tick(50)
        expect(gone()).toBe(true)
      })

      it('gives the region back at once when loading lasted the minimum duration', async () => {
        const { setProps } = await render(<Scene rootProps={{ minDuration: 300 }} />)
        await setProps({ loading: true })
        await tick(200)
        await tick(300)
        expect(blocked()).toBe(true)

        await setProps({ loading: false })
        await settle()

        expect(blocked()).toBe(false)
      })

      it('neither says it twice nor starts the clock again when it loads while held', async () => {
        const onBlockedChange = vi.fn()
        const { setProps } = await render(<Scene rootProps={{ onBlockedChange }} />)
        await setProps({ loading: true })
        await tick(200)
        await tick(100)
        expect(spoken()).toBe('Loading')
        status().textContent = ''

        await setProps({ loading: false })
        await setProps({ loading: true })
        await tick(200)
        await setProps({ loading: false })
        await tick(199)
        expect(blocked()).toBe(true)
        expect(onBlockedChange).toHaveBeenCalledTimes(1)
        expect(spoken()).toBe('')
        await tick(1)

        expect(blocked()).toBe(false)
        expect(onBlockedChange).toHaveBeenCalledTimes(2)
      })

      it('follows a delay and a minimum duration changed while it waits and holds', async () => {
        const { setProps } = await render(<Scene />)
        await setProps({ loading: true })
        await tick(100)
        await setProps({ rootProps: { delay: 1000 } })
        await tick(800)
        expect(blocked()).toBe(false)
        await setProps({ rootProps: { delay: 50 } })
        await settle()
        expect(blocked()).toBe(true)

        await setProps({ loading: false })
        await setProps({ rootProps: { delay: 50, minDuration: 2000 } })
        await tick(1500)
        expect(blocked()).toBe(true)
        await setProps({ rootProps: { delay: 50, minDuration: 0 } })
        await settle()
        expect(blocked()).toBe(false)
      })
    })

    describe('focus', () => {
      it('leaves the Content before it is inert and returns after', async () => {
        const { setProps } = await render(<Scene />)
        await focus(street())
        const field = street()
        const inertOnBlur: boolean[] = []
        field.addEventListener('blur', () => inertOnBlur.push(blocked()))

        await block(setProps)
        expect(inertOnBlur).toEqual([false])
        expect(document.activeElement).toBe(root())
        expect(root()).toHaveAttribute('tabindex', '-1')

        const inertOnFocus: boolean[] = []
        field.addEventListener('focus', () => inertOnFocus.push(blocked()))
        await release(setProps)

        expect(inertOnFocus).toEqual([false])
        expect(document.activeElement).toBe(field)
        expect(root()).not.toHaveAttribute('tabindex')
      })

      it('touches nothing when it was elsewhere', async () => {
        const { setProps } = await render(<Scene />)
        await focus(byTestId('before'))

        await block(setProps)
        expect(document.activeElement).toBe(byTestId('before'))
        expect(root()).not.toHaveAttribute('tabindex')
        await act(async () => {
          byTestId('before').blur()
        })
        await release(setProps)

        expect(document.activeElement).toBe(document.body)
      })

      it('does not pull back a user who moved on', async () => {
        const { setProps } = await render(<Scene />)
        await focus(street())
        await block(setProps)

        await focus(byTestId('after'))
        await release(setProps)

        expect(document.activeElement).toBe(byTestId('after'))
      })

      it('returns from the body', async () => {
        const { setProps } = await render(<Scene />)
        await focus(street())
        await block(setProps)

        await act(async () => {
          root().blur()
        })
        expect(document.activeElement).toBe(document.body)
        await release(setProps)

        expect(document.activeElement).toBe(street())
      })

      it.each([{ name: 'removed' }, { name: 'disabled' }])(
        'stays on the Root when the element was $name',
        async ({ name }) => {
          const { setProps } = await render(<Scene />)
          const field = street()
          await focus(field)
          await block(setProps)

          if (name === 'removed') {
            await setProps({ streetRemoved: true })
            expect(field.isConnected).toBe(false)
          } else {
            field.disabled = true
          }
          await release(setProps)

          expect(document.activeElement).toBe(root())
        },
      )

      it('leaves the Overlay for the element that was focused', async () => {
        const { setProps } = await render(<Scene />)
        await focus(street())
        await block(setProps)
        await focus(byTestId('cancel'))
        expect(document.activeElement).toBe(byTestId('cancel'))

        await release(setProps)

        expect(document.activeElement).toBe(street())
      })

      it('leaves the Overlay for the Root when the Content had no focus', async () => {
        const { setProps } = await render(<Scene />)
        await block(setProps)
        await focus(byTestId('cancel'))

        await release(setProps)

        expect(document.activeElement).toBe(root())
      })

      it('goes to finalFocus', async () => {
        const finalFocus = () => byTestId('after')
        const { setProps } = await render(<Scene rootProps={{ finalFocus }} />)
        await focus(street())
        await block(setProps)

        await release(setProps)

        expect(document.activeElement).toBe(byTestId('after'))
      })

      it('stays on the Root with finalFocus false', async () => {
        const { setProps } = await render(<Scene rootProps={{ finalFocus: false }} />)
        await focus(street())
        await block(setProps)

        await release(setProps)

        expect(document.activeElement).toBe(root())
      })

      it('returns to a focusable Content', async () => {
        const { setProps } = await render(<Scene contentProps={{ tabIndex: 0 }} />)
        await focus(content())
        expect(document.activeElement).toBe(content())
        await block(setProps)
        expect(document.activeElement).toBe(root())

        await release(setProps)

        expect(document.activeElement).toBe(content())
      })

      it('is found in a shadow tree', async () => {
        const host = document.createElement('div')
        document.body.append(host)
        onTestFinished(() => host.remove())
        const shadow = host.attachShadow({ mode: 'open' })
        const container = document.createElement('div')
        shadow.append(container)
        const { setProps } = await render(<Scene />, { container })
        const find = (id: string) => shadow.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
        await focus(find('street'))

        await setProps({ loading: true })
        await tick(210)
        expect(find('content')).toHaveAttribute('inert')
        expect(shadow.activeElement).toBe(find('root'))
        await tick(500)
        await setProps({ loading: false })
        await settle()

        expect(shadow.activeElement).toBe(find('street'))
      })

      it('works inside a modal Dialog, which stays open', async () => {
        const { setProps } = await render(<InDialog />)
        await tick(100)
        await focus(city())

        await block(setProps)
        await tick(100)
        expect(document.activeElement).toBe(root())
        expect(status().closest('[inert],[aria-busy],[aria-hidden="true"]')).toBeNull()
        await release(setProps)
        await tick(100)

        expect(byTestId('dialog')).toHaveAttribute('data-open')
        expect(document.activeElement).toBe(city())
      })
    })

    describe('one inside another', () => {
      it('returns to the element once both are given back, the inner one first', async () => {
        const { setProps } = await render(<Nested />)
        await focus(street())
        await setProps({ inner: true })
        await tick(210)
        await setProps({ outer: true })
        await tick(210)
        expect(document.activeElement).toBe(root('outer-root'))
        await tick(500)

        await setProps({ inner: false })
        await settle()
        expect(blocked()).toBe(false)
        expect(document.activeElement).toBe(root('outer-root'))
        await setProps({ outer: false })
        await settle()

        expect(document.activeElement).toBe(street())
      })

      it('waits on the inner Root when the outer one is given back first', async () => {
        const { setProps } = await render(<Nested />)
        await focus(street())
        await setProps({ outer: true })
        await tick(210)
        expect(document.activeElement).toBe(root('outer-root'))
        await setProps({ inner: true })
        await tick(710)
        expect(blocked()).toBe(true)

        await setProps({ outer: false })
        await settle()
        expect(document.activeElement).toBe(root())
        await setProps({ inner: false })
        await settle()

        expect(document.activeElement).toBe(street())
      })
    })

    describe('prop: onBlockedChange', () => {
      it('reports true when the Content is inert and false when it takes focus again', async () => {
        const seen: unknown[] = []
        const onBlockedChange = vi.fn((value: boolean, details: any) => {
          seen.push([value, details.reason, details.event instanceof Event, blocked()])
          if (!value) {
            city().focus()
          }
        })
        const { setProps } = await render(<Scene rootProps={{ onBlockedChange }} />)
        await focus(street())

        await block(setProps)
        await release(setProps)

        expect(seen).toEqual([
          [true, 'none', true, true],
          [false, 'none', true, false],
        ])
        expect(document.activeElement).toBe(city())
      })
    })

    describe('the announcements', () => {
      it('says the end after the start, and empties the region 7 s later', async () => {
        const { setProps } = await render(<Scene />)
        await tick(200)
        await block(setProps)
        expect(spoken()).toBe('Loading')

        await release(setProps)
        expect(spoken()).toBe('Loading finished')
        await tick(7000)

        expect(spoken()).toBe('')
      })

      it('says it again for the next load', async () => {
        const { setProps } = await render(<Scene />)
        await tick(200)
        await block(setProps)
        await release(setProps)
        await tick(50)

        await block(setProps)
        expect(spoken()).toBe('Loading')
        await release(setProps)

        expect(spoken()).toBe('Loading finished')
      })

      it.each([
        { name: 'no start', labels: { loading: '' }, during: '', after: '' },
        { name: 'no end', labels: { loaded: '' }, during: 'Loading', after: '' },
        {
          name: 'texts of its own',
          labels: { loading: 'Saving', loaded: 'Done' },
          during: 'Saving',
          after: 'Done',
        },
      ])('says $name with the labels prop', async ({ labels, during, after }) => {
        const { setProps } = await render(<Scene rootProps={{ labels }} />)
        await tick(200)

        await block(setProps)
        expect(spoken()).toBe(during)
        await release(setProps)

        expect(spoken()).toBe(after)
      })

      it('waits for a region that was just added', async () => {
        await render(<Scene loading rootProps={{ delay: 0 }} />)
        await tick(100)
        expect(blocked()).toBe(true)
        expect(spoken()).toBe('')
        await tick(150)

        expect(spoken()).toBe('Loading')
      })

      it('waits for it in a page that has been open for longer than the wait', async () => {
        await tick(1000)
        await render(<Scene loading rootProps={{ delay: 0 }} />)
        await tick(100)
        expect(blocked()).toBe(true)
        expect(spoken()).toBe('')
        await tick(150)

        expect(spoken()).toBe('Loading')
      })

      it('says no end when the start was not said yet', async () => {
        const { setProps } = await render(
          <Scene loading rootProps={{ delay: 0, minDuration: 0 }} />,
        )
        await tick(100)
        await setProps({ loading: false })
        await settle()
        expect(blocked()).toBe(false)
        await tick(1000)

        expect(spoken()).toBe('')
      })
    })

    describe('<LoadingOverlay.Overlay />', () => {
      let disabled: boolean | undefined
      const enableAnimations = () => {
        disabled = (globalThis as any).BASE_UI_ANIMATIONS_DISABLED
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
      }
      afterEach(() => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = disabled
      })

      it('starts for a frame and stays, inert, until its exit animation ends', async () => {
        enableAnimations()
        const { setProps } = await render(<Scene rootProps={{ delay: 0, minDuration: 0 }} />)
        await setProps({ loading: true })
        await settle()
        expect(overlay()).toHaveAttribute('data-starting-style', '')
        await tick(50)
        const element = overlay()!
        expect(element).not.toHaveAttribute('data-starting-style')
        const end = animate(element)

        await setProps({ loading: false })
        await tick(100)
        expect(blocked()).toBe(false)
        expect(overlay()).toBe(element)
        expect(element).toHaveAttribute('data-ending-style', '')
        expect(element).toHaveAttribute('data-closed', '')
        expect(element).not.toHaveAttribute('data-open')
        expect(element).toHaveAttribute('inert')
        end()
        await tick(50)

        expect(gone()).toBe(true)
      })

      it('comes back at once when it loads again during the exit', async () => {
        enableAnimations()
        const onBlockedChange = vi.fn()
        const { setProps } = await render(<Scene rootProps={{ onBlockedChange, minDuration: 0 }} />)
        await setProps({ loading: true })
        await tick(250)
        const element = overlay()!
        const end = animate(element)
        await setProps({ loading: false })
        await tick(50)
        expect(element).toHaveAttribute('data-ending-style')

        await setProps({ loading: true })
        await settle()
        expect(blocked()).toBe(true)
        expect(overlay()).toBe(element)
        expect(element).not.toHaveAttribute('data-ending-style')
        expect(element).not.toHaveAttribute('data-starting-style')
        expect(element).not.toHaveAttribute('inert')
        end()
        await tick(50)

        expect(overlay()).toBe(element)
        expect(onBlockedChange.mock.calls.map(([value]) => value)).toEqual([true, false, true])
      })

      it('is kept hidden and inert with keepMounted, and enters when shown', async () => {
        const { setProps } = await render(<Scene overlayProps={{ keepMounted: true }} />)
        const element = overlay()!
        expect(element).toHaveAttribute('hidden')
        expect(element).toHaveAttribute('inert')
        expect(element).toHaveAttribute('data-closed')

        await setProps({ loading: true })
        await tick(200)
        expect(element).not.toHaveAttribute('hidden')
        expect(element).not.toHaveAttribute('inert')
        expect(element).toHaveAttribute('data-starting-style')
        await tick(500)
        await setProps({ loading: false })
        await tick(50)

        expect(overlay()).toBe(element)
        expect(element).toHaveAttribute('hidden')
        expect(element).toHaveAttribute('inert')
      })
    })

    describe('unmounting', () => {
      it.each([
        { phase: 'waiting', at: 100, loading: true, calls: 0 },
        { phase: 'shown', at: 300, loading: true, calls: 1 },
        { phase: 'holding', at: 300, loading: false, calls: 1 },
      ])('reports nothing after it was removed while $phase', async ({ at, loading, calls }) => {
        const onBlockedChange = vi.fn()
        const { setProps, unmount } = await render(<Scene rootProps={{ onBlockedChange }} />)
        await setProps({ loading: true })
        await tick(at)
        await setProps({ loading })

        await act(async () => {
          unmount()
        })
        await tick(5000)

        expect(onBlockedChange).toHaveBeenCalledTimes(calls)
      })
    })

    describe('the warnings', () => {
      const watchWarnings = () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        onTestFinished(() => warn.mockRestore())
        return () => warn.mock.calls.flat().join(' ')
      }

      it.each([
        { name: 'no Content', parts: { content: false }, text: 'no Content is rendered' },
        { name: 'no Overlay', parts: { overlay: 'none' }, text: 'no Overlay is rendered' },
        {
          name: 'an Overlay in the Content',
          parts: { overlay: 'inside' },
          text: 'the Overlay is inside the Content',
        },
      ] as const)('warns about $name', async ({ parts, text }) => {
        const warned = watchWarnings()

        await render(<Incomplete {...parts} />)
        await tick(20)

        expect(warned()).toContain(text)
      })

      it('says nothing with every part', async () => {
        const warned = watchWarnings()

        await render(<Incomplete />)
        await tick(20)

        expect(blocked()).toBe(true)
        expect(warned()).not.toContain('LoadingOverlay')
      })
    })
  })

  // The web package has no server renderer: its suite skips describes of this name.
  describe('server-side rendering', () => {
    it('is rendered blocked, with its Overlay and an empty status region', async () => {
      const { container } = await renderToString(<Toggled />)
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement

      expect(find('content').hasAttribute('inert')).toBe(true)
      expect(find('content').getAttribute('aria-busy')).toBe('true')
      expect(find('overlay')).not.toBeNull()
      expect(find('overlay').hasAttribute('data-starting-style')).toBe(false)
      expect(find('root').querySelector('[role="status"]')!.textContent!.trim()).toBe('')
    })

    it('hydrates without an error or a warning, and is not held', async () => {
      const onBlockedChange = vi.fn()
      const { hydrate } = await renderToString(<Toggled onBlockedChange={onBlockedChange} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()
      expect(blocked()).toBe(true)
      expect(overlay()).not.toHaveAttribute('data-starting-style')

      await act(async () => {
        fireEvent.click(byTestId('toggle'))
      })
      await settle()

      expect(blocked()).toBe(false)
      expect(onBlockedChange.mock.calls.map(([value]) => value)).toEqual([false])
    })
  })

  describe.skipIf(isJSDOM)('in a browser', () => {
    const browser = async () => (await import('vitest/browser')).userEvent
    const instant = { delay: 0, minDuration: 0 }

    it('takes no layout but the app styles, and covers the region', async () => {
      await render(<Scene loading rootProps={instant} />)
      await frames(3)

      const region = root().getBoundingClientRect()
      const cover = overlay()!.getBoundingClientRect()
      expect(region.height).toBe(content().getBoundingClientRect().height)
      expect([cover.x, cover.y, cover.width, cover.height]).toEqual([
        region.x,
        region.y,
        region.width,
        region.height,
      ])
      expect(status().getBoundingClientRect().width).toBeLessThanOrEqual(1)
    })

    it('has Tab skip the Content and go on from the region', async () => {
      const keyboard = await browser()
      const { setProps } = await render(<Scene rootProps={instant} />)
      await focus(street())
      await setProps({ loading: true })
      await frames(3)
      expect(document.activeElement).toBe(root())

      await keyboard.keyboard('{Tab}')
      expect(document.activeElement).toBe(byTestId('cancel'))
      await keyboard.keyboard('{Tab}')
      expect(document.activeElement).toBe(byTestId('after'))
      expect(root()).not.toHaveAttribute('tabindex')
      await keyboard.keyboard('{Shift>}{Tab}{/Shift}')
      expect(document.activeElement).toBe(byTestId('cancel'))
      await keyboard.keyboard('{Shift>}{Tab}{/Shift}')
      expect(document.activeElement).toBe(byTestId('before'))
    })

    it('takes no press in the Content, even under an Overlay that lets presses through', async () => {
      const pointer = await browser()
      const onClick = vi.fn()
      const { setProps } = await render(
        <Scene
          rootProps={instant}
          overlayProps={{ style: { position: 'absolute', inset: '0px', pointerEvents: 'none' } }}
        />,
      )
      const save = content().querySelector('button')!
      save.addEventListener('click', onClick)
      const press = async () => {
        const region = root().getBoundingClientRect()
        const target = save.getBoundingClientRect()
        await pointer.click(root(), {
          position: {
            x: target.x - region.x + target.width / 2,
            y: target.y - region.y + target.height / 2,
          },
          force: true,
        } as any)
      }
      await press()
      expect(onClick).toHaveBeenCalledTimes(1)

      await setProps({ loading: true })
      await frames(3)
      await press()
      expect(onClick).toHaveBeenCalledTimes(1)

      await setProps({ loading: false })
      await frames(3)
      await press()
      expect(onClick).toHaveBeenCalledTimes(2)
    })
  })
})

describe('LoadingOverlay', () => {
  it.skipIf(!ported)('has the three parts', () => {
    expect(Object.keys(LoadingOverlay).sort()).toEqual(['Content', 'Overlay', 'Root'])
  })
})
