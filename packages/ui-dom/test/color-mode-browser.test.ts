import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ColorModeOptions } from '@hamur/ui-core'
import { createColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'
import { getColorModePrehydrationScript } from '../src/color-mode-prehydration'

const KEY = 'color-mode-browser'

describe.skipIf(typeof document === 'undefined')('color mode in a browser', () => {
  const made: ColorMode[] = []
  const make = (options?: ColorModeOptions) => {
    const colorMode = createColorMode({ storageKey: KEY, ...options })
    made.push(colorMode)
    return colorMode
  }
  const addFrame = () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    return frame.contentWindow as Window & typeof globalThis
  }

  afterEach(() => {
    for (const colorMode of made.splice(0)) colorMode.destroy()
    for (const frame of Array.from(document.querySelectorAll('iframe'))) frame.remove()
    for (const { name } of Array.from(document.documentElement.attributes)) {
      document.documentElement.removeAttribute(name)
    }
    localStorage.removeItem(KEY)
    document.cookie = `${KEY}=; path=/; max-age=0`
  })

  /** The backgrounds of the frames painted while the rest of the document is still to come. */
  async function paint(nonce: string) {
    localStorage.setItem(KEY, 'dark')
    const view = addFrame()
    const doc = view.document
    doc.open()
    doc.write(
      '<!doctype html><html><head>' +
        `<meta http-equiv="content-security-policy" content="script-src 'nonce-good'">` +
        '<style>html{background:rgb(255,255,255)}html.dark{background:rgb(0,0,0)}</style>' +
        `<script nonce="${nonce}">${getColorModePrehydrationScript({ storageKey: KEY })}</script>` +
        '</head><body><p>One</p>',
    )
    const seen = new Set<string>()
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => view.requestAnimationFrame(resolve))
      seen.add(view.getComputedStyle(doc.documentElement).backgroundColor)
    }
    doc.write('<p>Two</p></body></html>')
    doc.close()
    return Array.from(seen)
  }

  it('paints the stored choice on the first frame under a nonce policy', async () => {
    expect(await paint('good')).toEqual(['rgb(0, 0, 0)'])
  })

  it('is stopped by the policy without its nonce', async () => {
    expect(await paint('bad')).toEqual(['rgb(255, 255, 255)'])
  })

  it('takes a choice stored by another document', async () => {
    const colorMode = make()
    const view = addFrame()
    view.localStorage.setItem(KEY, 'dark')
    await vi.waitFor(() => expect(colorMode.getSnapshot().preference).toBe('dark'))
    view.localStorage.removeItem(KEY)
    await vi.waitFor(() => expect(colorMode.getSnapshot().preference).toBe('system'))
  })

  it('sends a choice kept in a cookie to another store', async () => {
    const first = make({ storage: 'cookie' })
    const onColorModeChange = vi.fn()
    const second = make({ storage: 'cookie', onColorModeChange })
    first.setPreference('dark')
    await vi.waitFor(() => expect(second.getSnapshot().preference).toBe('dark'))
    expect(onColorModeChange).toHaveBeenCalledTimes(1)
    expect(document.cookie).toContain(`${KEY}=dark`)
  })

  it('does not change what the browser reports for the system', async () => {
    const system = () => matchMedia('(prefers-color-scheme: dark)').matches
    const before = system()
    const colorMode = make()
    colorMode.setPreference(before ? 'light' : 'dark')
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    expect(system()).toBe(before)
    expect(colorMode.getSnapshot().systemMode).toBe(before ? 'dark' : 'light')
  })
})
