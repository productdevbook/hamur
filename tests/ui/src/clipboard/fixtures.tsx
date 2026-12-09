import * as React from 'react'
import { onTestFinished, vi } from 'vitest'
import { Clipboard } from '@base-ui/react/clipboard'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Clipboard suite. Upstream has no copy component: decision 57
 * (`docs/design/log/clipboard.md`) is the spec.
 *
 * Elements are found by `data-testid`: `root`, `label`, `input`, `value`, `trigger`,
 * `indicator`; the status region is the Root's last element child.
 */

export const URL_VALUE = 'https://example.com/r/42'

export interface ClipProps {
  rootProps?: Record<string, any>
  labelProps?: Record<string, any>
  inputProps?: Record<string, any>
  valueProps?: Record<string, any>
  triggerProps?: Record<string, any>
  indicatorProps?: Record<string, any>
  /** Rendered in the Trigger before the Indicator. */
  triggerText?: string
  /** Rendered in the Indicator in place of the icon. */
  indicatorChildren?: React.ReactNode
  noLabel?: boolean
  noInput?: boolean
  noValue?: boolean
  /** Suffixes every `data-testid`, for `Two`. */
  suffix?: string
}

/**
 * The plan's `Basic` without its value: a label "Share link", an input, a value, and a trigger
 * holding an icon in the Indicator and no text.
 */
export function Clip(props: ClipProps) {
  const suffix = props.suffix ?? ''
  return (
    <Clipboard.Root data-testid={`root${suffix}`} value={URL_VALUE} {...props.rootProps}>
      {props.noLabel ? null : (
        <Clipboard.Label data-testid={`label${suffix}`} {...props.labelProps}>
          Share link
        </Clipboard.Label>
      )}
      {props.noInput ? null : (
        <Clipboard.Input data-testid={`input${suffix}`} {...props.inputProps} />
      )}
      {props.noValue ? null : (
        <Clipboard.Value data-testid={`value${suffix}`} {...props.valueProps} />
      )}
      <Clipboard.Trigger data-testid={`trigger${suffix}`} {...props.triggerProps}>
        {props.triggerText}
        <Clipboard.Indicator data-testid={`indicator${suffix}`} {...props.indicatorProps}>
          {props.indicatorChildren ?? (
            <svg data-testid={`icon${suffix}`} viewBox="0 0 10 10">
              <path d="M0 0L10 10" />
            </svg>
          )}
        </Clipboard.Indicator>
      </Clipboard.Trigger>
    </Clipboard.Root>
  )
}

/** `value="https://example.com/r/42"`, an icon-only Trigger. */
export function Basic(props: ClipProps) {
  return <Clip {...props} />
}

/** The Trigger's text is "Copy link", next to the icon Indicator. */
export function TextTrigger(props: ClipProps) {
  return <Clip triggerText="Copy link" {...props} />
}

/** The Trigger's only text is inside the Indicator: "Copy", "Copied" once copied. */
export function IndicatorText(props: ClipProps) {
  return (
    <Clip
      {...props}
      indicatorProps={{
        render: (elementProps: any, state: any) => (
          <span {...elementProps}>{state.status === 'copied' ? 'Copied' : 'Copy'}</span>
        ),
        ...props.indicatorProps,
      }}
    />
  )
}

/** The Trigger's only text is "Copy", as plain children of the Indicator. */
export function IndicatorPlainText(props: ClipProps) {
  return <Clip indicatorChildren="Copy" {...props} />
}

/** A value function returning a string. */
export function SyncFunction(props: ClipProps & { value: () => string }) {
  return <Clip {...props} rootProps={{ value: props.value, ...props.rootProps }} />
}

/** A value function returning a promise the test settles. */
export function Async(props: ClipProps & { value: () => PromiseLike<string> }) {
  return <Clip {...props} rootProps={{ value: props.value, ...props.rootProps }} />
}

/** `timeout`, `Infinity` or a number. */
export function Timeout(props: ClipProps & { timeout: number }) {
  return <Clip {...props} rootProps={{ timeout: props.timeout, ...props.rootProps }} />
}

/** `labels={{ copied: '' }}`: success is not announced. */
export function Silent(props: ClipProps) {
  return <Clip {...props} rootProps={{ labels: { copied: '' }, ...props.rootProps }} />
}

export function Disabled(props: ClipProps) {
  return <Clip {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

/** A `value` from the parent's state, which the "Change" button sets to `next`. */
export function Controlled(props: ClipProps & { next: string }) {
  const [value, setValue] = React.useState(URL_VALUE)
  return (
    <div>
      <button type="button" data-testid="change" onClick={() => setValue(props.next)}>
        Change
      </button>
      <Clip {...props} rootProps={{ value, ...props.rootProps }} />
    </div>
  )
}

/** Two Roots: testids without a suffix, then with `-2` and the value "second". */
export function Two(props: { onFirst?: any; onSecond?: any }) {
  return (
    <div>
      <Clip rootProps={{ onStatusChange: props.onFirst }} />
      <Clip suffix="-2" rootProps={{ value: 'second', onStatusChange: props.onSecond }} />
    </div>
  )
}

export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const label = (suffix = '') => screen.getByTestId(`label${suffix}`)
export const input = (suffix = '') => screen.getByTestId(`input${suffix}`) as HTMLInputElement
export const valuePart = (suffix = '') => screen.getByTestId(`value${suffix}`)
export const trigger = (suffix = '') => screen.getByTestId(`trigger${suffix}`) as HTMLButtonElement
export const indicator = (suffix = '') => screen.getByTestId(`indicator${suffix}`)
/** The status region: the Root's last element child. */
export const region = (suffix = '') => root(suffix).lastElementChild as HTMLElement
/** The region's text without the marker a repeated message gets. */
export const announced = (suffix = '') => (region(suffix).textContent ?? '').replace(/⁠/g, '')

export const PARTS = ['root', 'label', 'input', 'value', 'trigger', 'indicator'] as const
export const part = (name: (typeof PARTS)[number]) => screen.getByTestId(name)

export const statuses = (onStatusChange: { mock: { calls: any[][] } }) =>
  onStatusChange.mock.calls.map((call) => call[0])
export const reasons = (onStatusChange: { mock: { calls: any[][] } }) =>
  onStatusChange.mock.calls.map((call) => call[1].reason)
export const lastDetails = (onStatusChange: { mock: { calls: any[][] } }) =>
  onStatusChange.mock.calls[onStatusChange.mock.calls.length - 1][1]

export function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

export interface FakeClipboardItem {
  items: Record<string, Promise<Blob> | Blob | string>
  types: string[]
}

export type WriteOutcome = 'resolve' | 'pending' | { reject: unknown }

export interface ClipboardStubOptions {
  /** What `writeText` and `write` return: resolved, pending until `settle`, or rejected. */
  outcome?: WriteOutcome
  /** `window.ClipboardItem` is a recording fake (default), or missing. */
  clipboardItem?: boolean
  /** `navigator.clipboard.write` exists (default). */
  write?: boolean
  /** `navigator.clipboard.writeText` exists (default). */
  writeText?: boolean
}

/**
 * Replaces `navigator.clipboard` and `window.ClipboardItem` until the test ends. Installed after
 * `render`: the test renderer's user-event installs its own clipboard on `navigator` when it is
 * set up, which would replace a stub installed before.
 *
 * `write` behaves as a browser's does with a `ClipboardItem` whose data is a promise: it waits for
 * the data, and when the data rejects it rejects with its own `NotAllowedError`, so a test can
 * tell the value's error from the write's.
 */
export function stubClipboard(options: ClipboardStubOptions = {}) {
  const { outcome = 'resolve', clipboardItem = true, write = true, writeText = true } = options
  const pending: Array<ReturnType<typeof deferred<void>>> = []
  const items: FakeClipboardItem[] = []

  const result = () => {
    if (outcome === 'resolve') {
      return Promise.resolve()
    }
    if (outcome === 'pending') {
      const next = deferred<void>()
      pending.push(next)
      return next.promise
    }
    return Promise.reject(outcome.reject)
  }

  const clipboard: Record<string, any> = {}
  if (writeText) {
    clipboard.writeText = vi.fn((_text: string) => result())
  }
  if (write) {
    clipboard.write = vi.fn(async (data: FakeClipboardItem[]) => {
      try {
        await Promise.all(data.flatMap((item) => Object.values(item.items)))
      } catch {
        throw new DOMException('The data could not be read.', 'NotAllowedError')
      }
      return result()
    })
  }

  class ClipboardItem implements FakeClipboardItem {
    items: FakeClipboardItem['items']
    types: string[]
    constructor(data: FakeClipboardItem['items']) {
      this.items = data
      this.types = Object.keys(data)
      items.push(this)
    }
  }

  const navigatorDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard')
  const itemDescriptor = Object.getOwnPropertyDescriptor(window, 'ClipboardItem')
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    get: () => clipboard,
  })
  Object.defineProperty(window, 'ClipboardItem', {
    configurable: true,
    writable: true,
    value: clipboardItem ? ClipboardItem : undefined,
  })
  onTestFinished(() => {
    restore(window.navigator, 'clipboard', navigatorDescriptor)
    restore(window, 'ClipboardItem', itemDescriptor)
  })

  return {
    writeText: clipboard.writeText as ReturnType<typeof vi.fn>,
    write: clipboard.write as ReturnType<typeof vi.fn>,
    items,
    /** Settles the oldest pending write. */
    async settle(next: 'resolve' | { reject: unknown } = 'resolve') {
      const oldest = pending.shift()
      if (!oldest) {
        throw new Error('No pending clipboard write.')
      }
      if (next === 'resolve') {
        oldest.resolve()
      } else {
        oldest.reject(next.reject)
      }
      await settle()
    },
  }
}

/** `navigator.clipboard` missing (an insecure context, an old browser) until the test ends. */
export function removeClipboard() {
  const descriptor = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard')
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: undefined })
  onTestFinished(() => restore(window.navigator, 'clipboard', descriptor))
}

/** Counts the reads of `navigator.clipboard` and `window.ClipboardItem` until the test ends. */
export function countClipboardReads() {
  const reads = { count: 0 }
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard')
  const itemDescriptor = Object.getOwnPropertyDescriptor(window, 'ClipboardItem')
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    get: () => {
      reads.count += 1
      return undefined
    },
  })
  Object.defineProperty(window, 'ClipboardItem', {
    configurable: true,
    get: () => {
      reads.count += 1
      return undefined
    },
  })
  onTestFinished(() => {
    restore(window.navigator, 'clipboard', navigatorDescriptor)
    restore(window, 'ClipboardItem', itemDescriptor)
  })
  return reads
}

function restore(target: object, key: string, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor)
  } else {
    Reflect.deleteProperty(target, key)
  }
}

/** Lets the write's promises and the framework's update finish. */
export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await Promise.resolve()
    }
  })
}

/**
 * Presses the Trigger with a script click and records what had happened when the click reached
 * the document, after the component's own handler: the calls of `spy` at that moment.
 */
export async function pressAndRecord(target: HTMLElement, spy: { mock: { calls: any[][] } }) {
  const seen: { calls: number; args: any[][] } = { calls: -1, args: [] }
  const listener = () => {
    seen.calls = spy.mock.calls.length
    seen.args = spy.mock.calls.map((call) => call.slice())
  }
  document.addEventListener('click', listener)
  try {
    await press(target)
  } finally {
    document.removeEventListener('click', listener)
  }
  return seen
}

/**
 * A script click on `target`, with the write's promises settled inside the same `act`: a stub
 * that resolves at once reports its result in a microtask after the click.
 */
export async function press(target: HTMLElement) {
  await act(async () => {
    await fireEvent.click(target)
    for (let index = 0; index < 5; index += 1) {
      await Promise.resolve()
    }
  })
}

/** A native `copy` event on `target`, as Ctrl+C or the context menu fire it. */
export async function copyFrom(target: HTMLElement) {
  await act(async () => {
    await fireEvent.copy(target)
  })
}

/** Advances the fake timers and lets the framework update. */
export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/** Fakes `setTimeout` and `clearTimeout` only, the `timeout` timer. */
export function useTimeoutTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  onTestFinished(() => {
    vi.useRealTimers()
  })
}

export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name.startsWith('aria-'))
}

export function statusAttributes(element: Element) {
  return element
    .getAttributeNames()
    .filter((name) => ['data-copying', 'data-copied', 'data-failed', 'data-status'].includes(name))
}
