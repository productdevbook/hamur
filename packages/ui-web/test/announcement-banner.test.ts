import { afterEach, expect, it } from 'vitest'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import '../src/announcement-banner/index'

const TAG = 'hamur-announcement-banner'
const ITEMS = [{ value: 'outage', priority: 1 }, { value: 'release' }]
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

afterEach(() => {
  localStorage.removeItem('announcement-banner')
  document.body.innerHTML = ''
})

/** The server HTML after its script ran, upgraded without `items`. */
async function upgrade(stored: string) {
  localStorage.setItem('announcement-banner', stored)
  const template = document.createElement('template')
  template.innerHTML = `<${TAG}><${TAG}-region role="region">
    <${TAG}-item value="outage">Uploads are failing.</${TAG}-item>
    <${TAG}-item value="release" hidden>Version 4 is out.</${TAG}-item>
  </${TAG}-region></${TAG}>`
  const root = template.content.firstElementChild as HTMLElement & { items: typeof ITEMS }
  const script = document.createElement('script')
  script.textContent = getAnnouncementBannerPrehydrationScript({ items: ITEMS })
  root.append(script)
  document.body.append(template.content)
  await settle()
  const isHidden = (part: string) => root.querySelector(`${TAG}-${part}`)!.hasAttribute('hidden')
  return {
    root,
    hidden: () => ['region', 'item[value=outage]', 'item[value=release]'].map(isHidden),
  }
}

it.each([
  { stored: '["outage"]', before: [false, true, false], after: [false, false, true], reset: '[]' },
  {
    stored: '["outage","release"]',
    before: [true, true, true],
    after: [false, true, false],
    reset: '["outage"]',
  },
])(
  'keeps what the script hid for $stored until `items` is set',
  async ({ stored, before, after, reset }) => {
    const { root, hidden } = await upgrade(stored)
    expect(hidden()).toEqual(before)
    root.items = ITEMS
    await settle()
    expect(hidden()).toEqual(before)
    localStorage.setItem('announcement-banner', reset)
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'announcement-banner',
        newValue: reset,
        storageArea: localStorage,
      }),
    )
    await settle()
    expect(hidden()).toEqual(after)
  },
)
