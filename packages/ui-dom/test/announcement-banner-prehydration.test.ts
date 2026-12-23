// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAnnouncementBannerCurrent, parseAnnouncementBannerStorage } from '@hamur/ui-core'
import type { AnnouncementBannerItem } from '@hamur/ui-core'
import { getAnnouncementBannerPrehydrationScript } from '../src/index'
import { getAnnouncementBannerPrehydrationScript as fromServer } from '../src/server-dom'

const KEY = 'announcement-banner'
const ITEMS: AnnouncementBannerItem[] = [
  { value: 'release' },
  { value: 'outage', priority: 2 },
  { value: 'fees', dismissible: false, priority: -1 },
]

/** Renders the banner as a server does, with its script, and runs it. */
function run(items: AnnouncementBannerItem[], { web = false } = {}) {
  const current = getAnnouncementBannerCurrent({ items, dismissed: [] })
  const open = (name: string, attrs = '') =>
    web ? `<hamur-${name} ${attrs}>` : `<div data-slot="${name}" ${attrs}>`
  const close = (name: string) => (web ? `</hamur-${name}>` : '</div>')
  document.body.innerHTML =
    open('announcement-banner') +
    open('announcement-banner-region', current === null ? 'hidden' : '') +
    items
      .map(
        ({ value }) =>
          open(
            'announcement-banner-item',
            `${web ? 'value' : 'data-value'}="${value.replaceAll('"', '&quot;')}" ${value === current ? '' : 'hidden'}`,
          ) + close('announcement-banner-item'),
      )
      .join('') +
    close('announcement-banner-region') +
    close('announcement-banner')
  const root = document.body.firstElementChild!
  const script = document.createElement('script')
  root.append(script)
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script)
  // eslint-disable-next-line no-new-func
  new Function(getAnnouncementBannerPrehydrationScript({ items })!)()
  const region = root.firstElementChild as HTMLElement
  const shown = Array.from(region.children)
    .filter((each) => !each.hasAttribute('hidden'))
    .map((each) => each.getAttribute('data-value') ?? each.getAttribute('value'))
  return { shown, hidden: region.hasAttribute('hidden') }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('getAnnouncementBannerPrehydrationScript', () => {
  it.each(
    [
      { name: 'nothing stored', raw: null },
      { name: 'one dismissed', raw: '["outage"]' },
      { name: 'all dismissed', raw: '["outage","release","fees"]' },
      { name: 'an unknown id', raw: '["other"]' },
      { name: 'a malformed value', raw: '{"outage":1}' },
      { name: 'no JSON', raw: '[' },
      { name: 'mixed members', raw: '[1,null,"outage"]' },
    ].flatMap((row) => [
      { ...row, web: false },
      { ...row, web: true },
    ]),
  )('shows what the primitive shows: $name, web $web', ({ raw, web }) => {
    if (raw !== null) localStorage.setItem(KEY, raw)
    const current = getAnnouncementBannerCurrent({
      items: ITEMS,
      dismissed: parseAnnouncementBannerStorage(raw) ?? [],
    })
    expect(run(ITEMS, { web })).toEqual({ shown: [current], hidden: false })
  })

  it('hides the region when nothing is left, and with an empty queue', () => {
    localStorage.setItem(KEY, '["a"]')
    expect(run([{ value: 'a' }])).toEqual({ shown: [], hidden: true })
    expect(run([])).toEqual({ shown: [], hidden: true })
  })

  it('leaves the server HTML when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(run(ITEMS)).toEqual({ shown: ['outage'], hidden: false })
  })

  it('takes any id, and cannot be closed by one', () => {
    const value = '</script><!--"\\\u2028'
    const script = getAnnouncementBannerPrehydrationScript({ items: [{ value }] })!
    expect(script.slice(script.lastIndexOf('}('))).not.toContain('<')
    localStorage.setItem(KEY, JSON.stringify([value]))
    expect(run([{ value }])).toEqual({ shown: [], hidden: true })
  })

  it.each([
    { name: 'a cookie', options: { storage: 'cookie' as const } },
    { name: 'no key', options: { storageKey: null } },
    { name: 'a controlled list', options: { dismissed: [] } },
  ])('is not there with $name', ({ options }) => {
    expect(getAnnouncementBannerPrehydrationScript({ items: ITEMS, ...options })).toBeNull()
  })

  it('is exported for servers', () => {
    expect(fromServer).toBe(getAnnouncementBannerPrehydrationScript)
  })
})
