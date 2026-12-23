// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnnouncementBannerItem } from '@hamur/ui-core'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/announcement-banner')
  return { ...k, kernel, ...module }
}

const KEY = 'announcement-banner'
const ITEMS: AnnouncementBannerItem[] = [{ value: 'release' }, { value: 'outage', priority: 1 }]
const TEXTS: Record<string, string> = {
  release: 'Version 4 is out.',
  outage: 'Uploads are failing.',
  late: 'Maintenance tonight.',
}

let s: Awaited<ReturnType<typeof load>>
const unmounts: (() => void)[] = []
const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))
const stored = () => localStorage.getItem(KEY)
const storageEvent = (newValue: string | null) =>
  window.dispatchEvent(
    new StorageEvent('storage', { key: KEY, newValue, storageArea: localStorage }),
  )
const fromOtherTab = (value: string | null) => {
  if (value === null) delete localStorage[KEY]
  else localStorage[KEY] = value
  storageEvent(value)
}
const active = () => document.activeElement as HTMLElement

function render(
  options: Record<string, unknown> = {},
  { status = true, values = undefined as string[] | undefined, hydrated = true } = {},
) {
  const items = (options.items ?? ITEMS) as AnnouncementBannerItem[]
  const instance = s.kernel.createInstance(s.announcementBannerPrimitive, {
    host: s.testHost.host(),
    options: { items, ...options } as never,
  })
  const parts: Record<string, { element: HTMLElement; close: HTMLElement; remove: () => void }> = {}
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.unshift(mounted.unmount)
    return mounted
  }
  const root = part(instance, 'root', { tag: 'div' })
  const live = status
    ? part(instance, 'status', { tag: 'div', container: () => root.element })
    : undefined
  const region = part(instance, 'region', { tag: 'section', container: () => root.element })
  const addItem = (value: string) => {
    const item = s.kernel.createInstance(s.announcementBannerItemPrimitive, {
      host: s.testHost.host(),
      options: { value, root: instance } as never,
    })
    const mounted = part(item, 'root', {
      tag: 'div',
      props: { id: value },
      container: () => region.element,
    })
    const link = document.createElement('a')
    link.href = '#details'
    link.textContent = TEXTS[value] ?? value
    mounted.element.append(link)
    const close = part(item, 'close', {
      tag: 'button',
      props: { id: `close-${value}` },
      container: () => mounted.element,
    })
    close.element.textContent = 'x'
    parts[value] = {
      element: mounted.element,
      close: close.element,
      remove: () => {
        close.unmount()
        mounted.unmount()
      },
    }
  }
  for (const value of values ?? items.map((item) => item.value)) addItem(value)
  if (hydrated) instance.hydrated()
  instance.commit()
  return {
    instance,
    root: root.element,
    region: region.element,
    status: live?.element,
    parts,
    addItem,
    update(next: Record<string, unknown>) {
      instance.update({ items, ...options, ...next } as never)
      instance.commit()
    },
    shown: () =>
      Object.keys(parts).filter(
        (value) => parts[value]!.element.isConnected && !parts[value]!.element.hidden,
      ),
  }
}
const text = async (element: Element | undefined) => {
  await wait(150)
  return element!.textContent!.trim()
}
const addButton = (id: string, position: 'prepend' | 'append') => {
  const button = document.createElement('button')
  button.id = id
  document.body[position](button)
  return button
}

beforeAll(async () => {
  s = await load()
})

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  document.body.innerHTML = ''
  document.cookie = `${KEY}=; path=/; max-age=0`
  vi.restoreAllMocks()
})

describe('what is shown', () => {
  it('shows the first message of the queue in a named region', async () => {
    const { region, parts, shown } = render()
    await wait()
    expect(shown()).toEqual(['outage'])
    expect(region.hidden).toBe(false)
    expect(region.getAttribute('aria-label')).toBe('Announcements')
    const item = parts.outage!.element
    expect(item.getAttribute('role')).toBe('group')
    expect(item.getAttribute('tabindex')).toBe('-1')
    expect(item.getAttribute('data-value')).toBe('outage')
    expect(item.hasAttribute('data-starting-style')).toBe(false)
    expect(parts.outage!.close.getAttribute('aria-label')).toBe('Dismiss announcement')
  })

  it('renders the first message on a server, before any Item is known', () => {
    const instance = s.kernel.createInstance(s.announcementBannerPrimitive, {
      host: s.testHost.host('server'),
      options: { items: ITEMS, defaultDismissed: ['outage'] } as never,
    })
    const hidden = (value: string) =>
      s.testHost.render(
        s.kernel.createInstance(s.announcementBannerItemPrimitive, {
          host: s.testHost.host('server'),
          options: { value, root: instance } as never,
        }),
        'root',
      ).result.attrs.hidden
    expect(hidden('outage')).toBe('')
    expect(hidden('release')).toBeUndefined()
  })

  it('hides the region while no message is shown', () => {
    const { region, shown } = render({ defaultDismissed: ['outage', 'release'] })
    expect(shown()).toEqual([])
    expect(region.hidden).toBe(true)
  })

  it('has no Close for a message that is not dismissible, which a stored id does not hide', () => {
    localStorage.setItem(KEY, '["outage"]')
    const { parts, shown } = render({
      items: [{ value: 'outage', dismissible: false }, { value: 'release' }],
    })
    expect(shown()).toEqual(['outage'])
    expect(parts.outage!.close.isConnected).toBe(false)
    expect(parts.release!.close.isConnected).toBe(true)
  })

  it('takes the labels', () => {
    const { region, parts } = render({ labels: { region: 'News', close: 'Hide' } })
    expect(region.getAttribute('aria-label')).toBe('News')
    expect(parts.outage!.close.getAttribute('aria-label')).toBe('Hide')
  })

  it('skips an entry without an Item and warns', async () => {
    const { shown } = render({}, { values: ['release'] })
    await wait()
    expect(shown()).toEqual(['release'])
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('`items` has "outage", but no Item'),
    )
  })
})

describe('dismissing', () => {
  it('shows the next message, reports the change and keeps it', () => {
    const onDismissedChange = vi.fn()
    const { region, parts, shown } = render({ onDismissedChange })
    parts.outage!.close.click()
    expect(shown()).toEqual(['release'])
    expect(stored()).toBe('["outage"]')
    const [value, details] = onDismissedChange.mock.calls[0]!
    expect(value).toEqual(['outage'])
    expect(details.reason).toBe('close-press')
    expect(details.trigger).toBe(parts.outage!.close)
    parts.release!.close.click()
    expect(region.hidden).toBe(true)
    expect(stored()).toBe('["outage","release"]')
    expect(onDismissedChange).toHaveBeenCalledTimes(2)
  })

  it('goes on after the instance is destroyed and kept again', () => {
    const { instance, parts, shown } = render()
    instance.keep()
    instance.destroy()
    instance.keep()
    parts.outage!.close.click()
    expect(shown()).toEqual(['release'])
    expect(stored()).toBe('["outage"]')
  })

  it('stays when the change is canceled', () => {
    const { parts, shown } = render({
      onDismissedChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    parts.outage!.close.click()
    expect(shown()).toEqual(['outage'])
    expect(stored()).toBeNull()
  })

  it('leaves a controlled list to the app, and stores and reads nothing', () => {
    localStorage.setItem(KEY, '["release"]')
    const onDismissedChange = vi.fn()
    const { parts, shown, update } = render({ dismissed: [], onDismissedChange })
    parts.outage!.close.click()
    expect(onDismissedChange).toHaveBeenCalledTimes(1)
    expect(shown()).toEqual(['outage'])
    update({ dismissed: ['outage'] })
    expect(shown()).toEqual(['release'])
    expect(stored()).toBe('["release"]')
    fromOtherTab('["outage","release"]')
    expect(onDismissedChange).toHaveBeenCalledTimes(1)
  })

  it('has imperative actions while mounted', () => {
    const actionsRef = {
      current: null as null | { dismiss(v: string): void; reset(v?: string): void },
    }
    const onDismissedChange = vi.fn()
    const { shown } = render({
      actionsRef,
      onDismissedChange,
      items: [...ITEMS, { value: 'late', dismissible: false, priority: -1 }],
    })
    actionsRef.current!.dismiss('late')
    expect(onDismissedChange).not.toHaveBeenCalled()
    actionsRef.current!.dismiss('outage')
    actionsRef.current!.dismiss('outage')
    actionsRef.current!.dismiss('release')
    expect(shown()).toEqual(['late'])
    actionsRef.current!.reset('release')
    expect(shown()).toEqual(['release'])
    actionsRef.current!.reset()
    expect(shown()).toEqual(['outage'])
    expect(stored()).toBe('[]')
    expect(onDismissedChange.mock.calls.map(([, details]) => details.reason)).toEqual(
      Array.from({ length: 4 }, () => 'imperative-action'),
    )
    for (const unmount of unmounts.splice(0)) unmount()
    expect(actionsRef.current).toBeNull()
  })
})

describe('storage', () => {
  it('reads the stored ids once hydrated, without a change or a write', () => {
    localStorage.setItem(KEY, '["outage"]')
    const write = vi.spyOn(Storage.prototype, 'setItem')
    const onDismissedChange = vi.fn()
    const { shown } = render({ onDismissedChange })
    expect(shown()).toEqual(['release'])
    expect(onDismissedChange).not.toHaveBeenCalled()
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps defaultDismissed when the stored value is malformed', () => {
    localStorage.setItem(KEY, '{')
    const { shown } = render({ defaultDismissed: ['outage'] })
    expect(shown()).toEqual(['release'])
  })

  it('takes a dismissal from another tab without writing it again', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem')
    const onDismissedChange = vi.fn()
    const { shown } = render({ onDismissedChange })
    fromOtherTab('["outage"]')
    expect(shown()).toEqual(['release'])
    expect(onDismissedChange.mock.calls[0]![1].reason).toBe('storage')
    fromOtherTab('["outage"]')
    expect(onDismissedChange).toHaveBeenCalledTimes(1)
    fromOtherTab(null)
    expect(shown()).toEqual(['outage'])
    expect(write).not.toHaveBeenCalled()
  })

  it('reads, keeps and listens under another storageKey once it changes', () => {
    const other = 'announcement-banner-other'
    localStorage.setItem(KEY, '["outage"]')
    localStorage.setItem(other, '["release"]')
    const onDismissedChange = vi.fn()
    const { parts, shown, update } = render({ onDismissedChange })
    expect(shown()).toEqual(['release'])
    update({ onDismissedChange, storageKey: other })
    expect(shown()).toEqual(['outage'])
    expect(onDismissedChange).toHaveBeenCalledTimes(1)
    expect(onDismissedChange.mock.calls[0]![1].reason).toBe('storage')
    parts.outage!.close.click()
    expect(localStorage.getItem(other)).toBe('["release","outage"]')
    expect(stored()).toBe('["outage"]')
    fromOtherTab('[]')
    expect(shown()).toEqual([])
    update({ onDismissedChange, storageKey: null })
    expect(shown()).toEqual(['outage'])
    parts.outage!.close.click()
    expect(localStorage.getItem(other)).toBe('["release","outage"]')
  })

  it('adds to what another tab stored before its event, which then changes nothing', () => {
    const { parts, shown } = render()
    localStorage.setItem(KEY, '["release"]')
    expect(shown()).toEqual(['outage'])
    parts.outage!.close.click()
    expect(stored()).toBe('["release","outage"]')
    expect(shown()).toEqual([])
    storageEvent('["release"]')
    expect(shown()).toEqual([])
  })

  it('goes on from its own ids when storage takes none', () => {
    localStorage.setItem(KEY, '[]')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    const { parts, shown } = render()
    parts.outage!.close.click()
    parts.release!.close.click()
    expect(shown()).toEqual([])
  })

  it('keeps the ids in a cookie', () => {
    const { parts } = render({ storage: 'cookie' })
    parts.outage!.close.click()
    expect(decodeURIComponent(document.cookie)).toContain(`${KEY}=["outage"]`)
    expect(stored()).toBeNull()
  })

  it('keeps nothing with a storageKey of null', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem')
    const { parts, shown } = render({ storageKey: null })
    parts.outage!.close.click()
    expect(shown()).toEqual(['release'])
    expect(write).not.toHaveBeenCalled()
  })
})

describe('focus', () => {
  it('goes to the next message, not to its Close', () => {
    const { parts } = render()
    parts.outage!.close.focus()
    parts.outage!.close.click()
    expect(active()).toBe(parts.release!.element)
  })

  it('goes to finalFocus after the last message', () => {
    addButton('before', 'prepend').focus()
    const target = addButton('target', 'append')
    const { parts } = render({ items: [{ value: 'outage' }], finalFocus: () => target })
    parts.outage!.close.focus()
    parts.outage!.close.click()
    expect(active()).toBe(target)
  })

  it('goes back to where it came from after the last message', () => {
    const before = addButton('before', 'prepend')
    const { parts } = render()
    addButton('after', 'append')
    before.focus()
    parts.outage!.close.focus()
    parts.outage!.close.click()
    parts.release!.close.focus()
    parts.release!.close.click()
    expect(active()).toBe(before)
  })

  it('goes to the next element after the banner when the origin is gone', () => {
    const before = addButton('before', 'prepend')
    const { parts } = render({ items: [{ value: 'outage' }] })
    const after = addButton('after', 'append')
    before.focus()
    parts.outage!.close.focus()
    before.disabled = true
    parts.outage!.close.click()
    expect(active()).toBe(after)
  })

  it('stays where it is when the message does not hold it', () => {
    const before = addButton('before', 'prepend')
    const { parts, shown } = render()
    before.focus()
    parts.outage!.close.click()
    expect(shown()).toEqual(['release'])
    expect(active()).toBe(before)
  })

  it('moves when the app removes the message that holds it', async () => {
    const { parts, update } = render()
    parts.outage!.close.focus()
    parts.outage!.remove()
    update({ items: [{ value: 'release' }] })
    await wait()
    expect(active()).toBe(parts.release!.element)
  })

  it('goes back to where it came from after the app removed the message that held it', async () => {
    const before = addButton('before', 'prepend')
    const { parts, update } = render()
    before.focus()
    parts.outage!.close.focus()
    parts.outage!.remove()
    update({ items: [{ value: 'release' }] })
    await wait()
    expect(active()).toBe(parts.release!.element)
    parts.release!.close.focus()
    parts.release!.close.click()
    expect(active()).toBe(before)
  })

  it('moves when the Items are bound again in the commit that removes the one that holds it', async () => {
    const { parts, addItem, update } = render()
    parts.outage!.close.focus()
    parts.outage!.remove()
    parts.release!.remove()
    update({ items: [{ value: 'release' }] })
    addItem('release')
    await wait()
    expect(active()).toBe(parts.release!.element)
  })

  it('moves when another tab dismisses the message that holds it', () => {
    const { parts } = render()
    parts.outage!.close.focus()
    fromOtherTab('["outage"]')
    expect(active()).toBe(parts.release!.element)
  })

  it('makes a more important message wait until it leaves', async () => {
    const before = addButton('before', 'prepend')
    const { parts, addItem, update, shown, status } = render()
    parts.outage!.close.focus()
    addItem('late')
    update({ items: [...ITEMS, { value: 'late', priority: 9 }] })
    expect(await text(status)).toBe('')
    expect(shown()).toEqual(['outage'])
    expect(active()).toBe(parts.outage!.close)
    before.focus()
    expect(await text(status)).toBe(TEXTS.late)
    expect(shown()).toEqual(['late'])
    expect(active()).toBe(before)
  })
})

describe('the Status', () => {
  const arrive = (view: ReturnType<typeof render>, entry: Partial<AnnouncementBannerItem> = {}) => {
    view.addItem('late')
    view.update({ items: [...ITEMS, { value: 'late', priority: 9, ...entry }] })
  }

  it('is a polite live region outside the Region, empty after load', async () => {
    const { status, region } = render()
    expect(status!.getAttribute('role')).toBe('status')
    expect(region.contains(status!)).toBe(false)
    expect(await text(status)).toBe('')
  })

  it('says the text of a message that arrives, without its Close', async () => {
    const view = render()
    arrive(view)
    expect(await text(view.status)).toBe(TEXTS.late)
    expect(view.shown()).toEqual(['late'])
  })

  it('leaves out what is not rendered', async () => {
    const view = render()
    view.addItem('late')
    view.parts.late!.element.insertAdjacentHTML(
      'beforeend',
      '<b hidden>no</b><b style="display:none">no</b><b style="visibility:hidden">no</b><style>no{}</style>',
    )
    expect(view.parts.late!.element.hidden).toBe(true)
    view.update({ items: [...ITEMS, { value: 'late', priority: 9 }] })
    expect(await text(view.status)).toBe(TEXTS.late)
  })

  it('says `announcement` in its place', async () => {
    const view = render()
    arrive(view, { announcement: 'Maintenance at ten.' })
    expect(await text(view.status)).toBe('Maintenance at ten.')
  })

  it('says nothing for a message promoted by a dismissal or brought back by a reset', async () => {
    const actionsRef = { current: null as null | { reset(value?: string): void } }
    const view = render({ actionsRef })
    arrive(view, { priority: -1 })
    view.parts.outage!.close.click()
    view.parts.release!.close.click()
    expect(view.shown()).toEqual(['late'])
    expect(await text(view.status)).toBe('')
    view.parts.late!.close.click()
    actionsRef.current!.reset('late')
    expect(view.shown()).toEqual(['late'])
    expect(await text(view.status)).toBe('')
  })

  it('says nothing for a queued message when the app removes the one before it', async () => {
    const view = render()
    view.update({ items: [{ value: 'release' }] })
    expect(view.shown()).toEqual(['release'])
    expect(await text(view.status)).toBe('')
  })

  it('warns when a message arrives and there is no Status', async () => {
    const view = render({}, { status: false })
    await wait()
    expect(console.warn).not.toHaveBeenCalled()
    arrive(view)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('there is no Status'))
  })
})

describe('transitions', () => {
  it('starts an arriving message with its starting style for a frame', async () => {
    const { parts } = render()
    parts.outage!.close.click()
    expect(parts.release!.element.hasAttribute('data-starting-style')).toBe(true)
    await wait(60)
    expect(parts.release!.element.hasAttribute('data-starting-style')).toBe(false)
  })

  it('keeps a leaving message, inert, until its animation finished', async () => {
    let finish = () => {}
    const { parts, region, shown } = render({ items: [{ value: 'outage' }] })
    const animation = {
      playState: 'running',
      pending: false,
      finished: new Promise<void>((resolve) => {
        finish = resolve
      }),
    }
    const { element, close } = parts.outage!
    element.getAnimations = () => [animation as unknown as Animation]
    close.click()
    expect(shown()).toEqual(['outage'])
    expect(region.hidden).toBe(false)
    expect(element.hasAttribute('data-ending-style')).toBe(true)
    expect(element.hasAttribute('inert')).toBe(true)
    await wait(60)
    expect(shown()).toEqual(['outage'])
    element.getAnimations = () => []
    finish()
    await wait(60)
    expect(shown()).toEqual([])
    expect(region.hidden).toBe(true)
    expect(element.hasAttribute('data-ending-style')).toBe(false)
  })
})
