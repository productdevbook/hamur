import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  HeaderMenu,
  KEY,
  Reader,
  SettingsRow,
  TwoStates,
  createStore,
  fromOtherTab,
  hasServerRender,
  resetColorMode,
  root,
  stubSystem,
  text,
} from './fixtures'

/**
 * Color Mode: each adapter's `useColorMode` over one `createColorMode` store (the binding, its
 * lifetime, the server render and hydration) and the three controls of the docs recipes. The store,
 * the script and the server helpers are tested in `@hamur/ui-core` and `@hamur/ui-dom`.
 */
describe('Color Mode', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    resetColorMode()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const expectText = async (value: string, id?: string) => {
    await waitFor(() => expect(text(id)).toBe(value))
  }

  describe('useColorMode', () => {
    it('shows the stored choice and follows each choice', async () => {
      stubSystem('light')
      localStorage.setItem(KEY, 'dark')
      const { colorMode } = createStore()
      const { user } = await render(<Reader colorMode={colorMode} />)
      await expectText('dark dark light false')
      expect(root()).toEqual({ mode: 'dark', preference: 'dark', dark: true })
      for (const [preference, mode] of [
        ['light', 'light'],
        ['system', 'light'],
        ['dark', 'dark'],
        ['system', 'light'],
      ] as const) {
        await user.click(screen.getByTestId(`reader-${preference}`))
        await expectText(`${preference} ${mode} light false`)
        expect(root()).toEqual({ mode, preference, dark: mode === 'dark' })
        expect(localStorage.getItem(KEY)).toBe(preference)
      }
    })

    it('keeps two components of one store in step', async () => {
      stubSystem('light')
      const { colorMode } = createStore()
      const { user } = await render(
        <div>
          <Reader colorMode={colorMode} />
          <Reader colorMode={colorMode} id="other" />
        </div>,
      )
      await expectText('system light light false', 'other')
      await user.click(screen.getByTestId('reader-dark'))
      await expectText('dark dark light false', 'other')
      await expectText('dark dark light false')
    })

    it('follows the system under `system`, and reports it under a choice', async () => {
      const setSystem = stubSystem('light')
      const { colorMode } = createStore()
      const { user } = await render(<Reader colorMode={colorMode} />)
      await expectText('system light light false')
      await setSystem('dark')
      await expectText('system dark dark false')
      await user.click(screen.getByTestId('reader-light'))
      await expectText('light light dark false')
      await setSystem('light')
      await expectText('light light light false')
      await setSystem('dark')
      await expectText('light light dark false')
      expect(root()).toEqual({ mode: 'light', preference: 'light', dark: false })
    })

    it('follows a choice made in another tab', async () => {
      stubSystem('light')
      const { colorMode } = createStore()
      await render(<Reader colorMode={colorMode} />)
      await expectText('system light light false')
      await fromOtherTab('dark')
      await expectText('dark dark light false')
      await fromOtherTab(null)
      await expectText('system light light false')
    })

    it('shows a choice made between its render and its subscription', async () => {
      stubSystem('light')
      const { colorMode, listeners } = createStore()
      const log: string[] = []
      const listenersAtChoice: number[] = []
      await render(
        <Reader
          colorMode={colorMode}
          log={log}
          onRender={() => {
            if (listenersAtChoice.length === 0) {
              listenersAtChoice.push(listeners())
              colorMode.setPreference('dark')
            }
          }}
        />,
      )
      await expectText('dark dark light false')
      expect(listenersAtChoice).toEqual([0])
      expect(log[0]).toMatch(/^system /)
    })

    it('stops following on unmount and leaves the store running', async () => {
      const setSystem = stubSystem('light')
      const { colorMode, listeners } = createStore()
      const view = await render(<Reader colorMode={colorMode} />)
      await waitFor(() => expect(listeners()).toBeGreaterThan(0))
      view.unmount()
      await waitFor(() => expect(listeners()).toBe(0))
      await setSystem('dark')
      expect(root()).toEqual({ mode: 'dark', preference: 'system', dark: true })
      await act(async () => colorMode.setPreference('light'))
      expect(root()).toEqual({ mode: 'light', preference: 'light', dark: false })
      await render(<Reader colorMode={colorMode} />)
      await expectText('light light dark false')
    })

    it('keeps updating the component that stays when another one leaves', async () => {
      stubSystem('light')
      const { colorMode, listeners } = createStore()
      function Pair({ both }: { both: boolean }) {
        return (
          <div>
            <Reader key="first" colorMode={colorMode} />
            {both ? <Reader key="second" colorMode={colorMode} id="other" /> : null}
          </div>
        )
      }
      const view = await render(<Pair both />)
      await waitFor(() => expect(listeners()).toBeGreaterThan(0))
      const two = listeners()
      await view.setProps({ both: false })
      expect(screen.queryByTestId('other-state')).toBe(null)
      await waitFor(() => expect(listeners()).toBe(two / 2))
      await view.user.click(screen.getByTestId('reader-dark'))
      await expectText('dark dark light false')
    })

    it('keeps the reader`s choice while `forcedMode` is set', async () => {
      stubSystem('dark')
      localStorage.setItem(KEY, 'dark')
      const { colorMode } = createStore({ forcedMode: 'light' })
      const { user } = await render(<Reader colorMode={colorMode} />)
      await expectText('dark light dark true')
      await user.click(screen.getByTestId('reader-system'))
      expect(text()).toBe('dark light dark true')
      expect(localStorage.getItem(KEY)).toBe('dark')
      expect(root()).toEqual({ mode: 'light', preference: 'dark', dark: false })
    })
  })

  describe.skipIf(!hasServerRender)('server render and hydration', () => {
    it.each([
      { name: 'a dark cookie', serverPreference: 'dark', expected: 'dark dark' },
      { name: 'a light cookie', serverPreference: 'light', expected: 'light light' },
      { name: 'a `system` cookie', serverPreference: 'system', expected: 'system undefined' },
      { name: 'no cookie', serverPreference: null, expected: 'system undefined' },
      { name: 'no value', serverPreference: undefined, expected: 'system undefined' },
    ])('renders $name on the server, whatever the store holds', async (row) => {
      stubSystem('dark')
      localStorage.setItem(KEY, row.expected.startsWith('light') ? 'dark' : 'light')
      const { colorMode } = createStore()
      await renderToString(<Reader colorMode={colorMode} serverPreference={row.serverPreference} />)
      expect(text()).toBe(`${row.expected} undefined false`)
    })

    it('keeps no request`s value for the next render', async () => {
      stubSystem('light')
      const { colorMode } = createStore()
      const first = await renderToString(<Reader colorMode={colorMode} serverPreference="dark" />)
      expect(text()).toBe('dark dark undefined false')
      first.container.innerHTML = ''
      await renderToString(<Reader colorMode={colorMode} />)
      expect(text()).toBe('system undefined undefined false')
    })

    it.each([
      {
        name: 'the server preference',
        serverPreference: 'dark',
        server: 'dark dark undefined false',
      },
      {
        name: 'the default without one',
        serverPreference: undefined,
        server: 'system undefined undefined false',
      },
    ])('hydrates with $name, then shows the store', async ({ serverPreference, server }) => {
      stubSystem('light')
      localStorage.setItem(KEY, 'light')
      const { colorMode, listeners } = createStore()
      const log: string[] = []
      const { hydrate } = await renderToString(
        <Reader colorMode={colorMode} serverPreference={serverPreference} log={log} />,
      )
      expect(text()).toBe(server)
      log.length = 0
      const warn = vi.spyOn(console, 'warn')
      const error = vi.spyOn(console, 'error')
      await hydrate()
      await expectText('light light light false')
      expect(log[0]).toBe(server)
      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
      expect(listeners()).toBeGreaterThan(0)
    })

    it('hydrates the segment recipe with the server preference checked', async () => {
      stubSystem('light')
      localStorage.setItem(KEY, 'light')
      const { colorMode } = createStore()
      const { hydrate } = await renderToString(
        <SettingsRow colorMode={colorMode} serverPreference="dark" />,
      )
      const radio = (name: string) => screen.getByRole('radio', { name })
      expect(radio('Dark')).toHaveAttribute('aria-checked', 'true')
      expect(radio('Light')).toHaveAttribute('aria-checked', 'false')
      const error = vi.spyOn(console, 'error')
      await hydrate()
      await waitFor(() => expect(radio('Light')).toHaveAttribute('aria-checked', 'true'))
      expect(radio('Dark')).toHaveAttribute('aria-checked', 'false')
      expect(error).not.toHaveBeenCalled()
    })
  })

  describe('recipe: settings row', () => {
    const radio = (name: string) => screen.getByRole('radio', { name })
    const expectChecked = async (checked: string) => {
      await waitFor(() => expect(radio(checked)).toHaveAttribute('aria-checked', 'true'))
      for (const name of ['Light', 'System', 'Dark']) {
        expect(radio(name)).toHaveAttribute('aria-checked', String(name === checked))
      }
    }

    it('is a named radio group that applies a click', async () => {
      stubSystem('light')
      const { colorMode } = createStore()
      const { user } = await render(<SettingsRow colorMode={colorMode} />)
      expect(screen.getByRole('radiogroup', { name: 'Color mode' })).not.toBe(null)
      expect(screen.getAllByRole('radio')).toHaveLength(3)
      await expectChecked('System')
      await user.click(radio('Dark'))
      await expectChecked('Dark')
      expect(root()).toEqual({ mode: 'dark', preference: 'dark', dark: true })
      await fromOtherTab('light')
      await expectChecked('Light')
    })

    it('checks and applies each arrow press', async () => {
      stubSystem('light')
      localStorage.setItem(KEY, 'light')
      const { colorMode } = createStore()
      const { user } = await render(<SettingsRow colorMode={colorMode} />)
      await expectChecked('Light')
      await act(async () => radio('Light').focus())
      await user.keyboard('{ArrowRight}')
      await expectChecked('System')
      expect(radio('System')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      await expectChecked('Dark')
      expect(radio('Dark')).toHaveFocus()
      expect(root()).toEqual({ mode: 'dark', preference: 'dark', dark: true })
    })

    it('is disabled while `forcedMode` is set', async () => {
      stubSystem('light')
      const { colorMode } = createStore({ forcedMode: 'dark' })
      const { user } = await render(<SettingsRow colorMode={colorMode} />)
      await user.click(radio('Light'))
      expect(radio('Light')).toHaveAttribute('aria-disabled', 'true')
      expect(radio('Light')).toHaveAttribute('aria-checked', 'false')
      expect(localStorage.getItem(KEY)).toBe(null)
    })
  })

  describe('recipe: header menu', () => {
    const item = (name: string) => screen.getByRole('menuitemradio', { name })

    it('moves with the arrows, applies on Enter and gives the focus back', async () => {
      stubSystem('light')
      const { colorMode } = createStore()
      const { user } = await render(<HeaderMenu colorMode={colorMode} />)
      const trigger = screen.getByRole('button', { name: 'Color mode' })
      await act(async () => trigger.focus())
      await user.keyboard('[Enter]')
      await waitFor(() => expect(item('Light')).toHaveFocus())
      expect(screen.getAllByRole('menuitemradio')).toHaveLength(3)
      expect(item('System')).toHaveAttribute('aria-checked', 'true')
      expect(item('Dark')).toHaveAttribute('aria-checked', 'false')
      await user.keyboard('[ArrowDown][ArrowDown]')
      await waitFor(() => expect(item('Dark')).toHaveFocus())
      expect(item('System')).toHaveAttribute('aria-checked', 'true')
      expect(localStorage.getItem(KEY)).toBe(null)
      await user.keyboard('[Enter]')
      await waitFor(() => expect(screen.queryByRole('menu')).toBe(null))
      await waitFor(() => expect(trigger).toHaveFocus())
      expect(root()).toEqual({ mode: 'dark', preference: 'dark', dark: true })
      await user.keyboard('[Enter]')
      await waitFor(() => expect(item('Dark')).toHaveAttribute('aria-checked', 'true'))
      expect(item('System')).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('recipe: two states', () => {
    const toggle = () => screen.getByRole('button', { name: 'Dark mode' })
    const expectPressed = async (pressed: boolean) => {
      await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', String(pressed)))
    }

    it('is pressed while the page is dark, and a press leaves `system`', async () => {
      const setSystem = stubSystem('dark')
      const { colorMode } = createStore()
      const { user } = await render(<TwoStates colorMode={colorMode} />)
      await expectPressed(true)
      await setSystem('light')
      await expectPressed(false)
      await setSystem('dark')
      await expectPressed(true)
      await user.click(toggle())
      await expectPressed(false)
      expect(root()).toEqual({ mode: 'light', preference: 'light', dark: false })
      await setSystem('light')
      await setSystem('dark')
      await expectPressed(false)
      await user.click(toggle())
      await expectPressed(true)
      expect(localStorage.getItem(KEY)).toBe('dark')
    })
  })
})
