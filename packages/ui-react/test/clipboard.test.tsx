import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Clipboard } from '../src/clipboard'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const TIMEOUT = 1000

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'clipboard')
})

function stubWrite(write: () => Promise<void>) {
  const writeText = vi.fn(write)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  return writeText
}

const trigger = () => container.querySelector('button')!
const press = () => act(async () => trigger().click())
const has = (name: string) => trigger().hasAttribute(`data-${name}`)

describe('Clipboard in <Activity>', () => {
  const onStatusChange = vi.fn()
  const show = (mode: 'visible' | 'hidden', timeout = TIMEOUT) =>
    act(async () =>
      root.render(
        <React.Activity mode={mode}>
          <Clipboard.Root value="text" timeout={timeout} onStatusChange={onStatusChange}>
            <Clipboard.Trigger>Copy</Clipboard.Trigger>
          </Clipboard.Root>
        </React.Activity>,
      ),
    )
  const statuses = () => onStatusChange.mock.calls.map(([status]) => status)
  beforeEach(() => onStatusChange.mockClear())

  it('is idle when shown again, the timeout having ended with the hide', async () => {
    stubWrite(async () => {})
    await show('visible')
    await press()
    expect(has('copied')).toBe(true)
    await show('hidden')
    expect(statuses()).toEqual(['copying', 'copied'])
    await show('visible')
    expect(has('copied')).toBe(false)
    expect(statuses()).toEqual(['copying', 'copied', 'idle'])
  })

  it('copies again when it was hidden while copying', async () => {
    const write = stubWrite(() => new Promise(() => {}))
    await show('visible')
    await press()
    expect(has('copying')).toBe(true)
    await show('hidden')
    await show('visible')
    expect(has('copying')).toBe(false)
    await press()
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('keeps a status without a timeout', async () => {
    stubWrite(async () => {})
    await show('visible', Infinity)
    await press()
    await show('hidden', Infinity)
    await show('visible', Infinity)
    expect(has('copied')).toBe(true)
    expect(statuses()).toEqual(['copying', 'copied'])
  })
})
