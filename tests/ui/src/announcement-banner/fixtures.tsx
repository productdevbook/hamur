import * as React from 'react'
import { AnnouncementBanner } from '@base-ui/react/announcement-banner'
import { Sticky } from '@base-ui/react/sticky'
import { act, screen } from '@mui/internal-test-utils'
import { realWait } from '../neutral/timing'

export { AnnouncementBanner }

export const KEY = 'announcement-banner-neutral'
export const DEFAULT_KEY = 'announcement-banner'
export const OTHER_KEY = 'announcement-banner-other'

export interface Message {
  value: string
  priority?: number
  announcement?: string
  dismissible?: boolean
}

export const OUTAGE: Message = { value: 'outage', priority: 1 }
export const RELEASE: Message = { value: 'release' }
export const SURVEY: Message = { value: 'survey', priority: 5 }
export const ITEMS = [OUTAGE, RELEASE]
export const VALUES = ['outage', 'release', 'survey']

export const TEXT: Record<string, string> = {
  outage: 'Uploads are failing.',
  release: 'Version 4 is out.',
  survey: 'Take the survey.',
}

export interface BannerProps {
  items?: Message[]
  rootProps?: Record<string, any>
  itemProps?: Record<string, any>
  closeProps?: Record<string, any>
  status?: boolean
  /** Without the buttons around the banner. */
  bare?: boolean
}

export function Banner(props: BannerProps) {
  const { items = ITEMS, status = true, bare = false } = props
  return (
    <div>
      {bare ? null : (
        <button type="button" data-testid="before">
          Before
        </button>
      )}
      <AnnouncementBanner.Root
        data-testid="root"
        storageKey={KEY}
        items={items}
        {...props.rootProps}
      >
        {status ? <AnnouncementBanner.Status data-testid="status" /> : null}
        <AnnouncementBanner.Region data-testid="region">
          {items.map(({ value }) => (
            <AnnouncementBanner.Item
              key={value}
              value={value}
              data-testid={`item-${value}`}
              {...props.itemProps}
            >
              <span>{TEXT[value] ?? value}</span>{' '}
              <AnnouncementBanner.Close data-testid={`close-${value}`} {...props.closeProps}>
                x
              </AnnouncementBanner.Close>
            </AnnouncementBanner.Item>
          ))}
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
      {bare ? null : (
        <>
          <button type="button" data-testid="after">
            After
          </button>
          <button type="button" data-testid="elsewhere">
            Elsewhere
          </button>
        </>
      )}
    </div>
  )
}

export function AnnouncementOnly(props: { items: Message[] }) {
  return (
    <AnnouncementBanner.Root storageKey={KEY} items={props.items}>
      <AnnouncementBanner.Status data-testid="status" />
      <AnnouncementBanner.Region data-testid="region">
        <AnnouncementBanner.Item value="release" data-testid="item-release">
          {TEXT.release}
        </AnnouncementBanner.Item>
      </AnnouncementBanner.Region>
    </AnnouncementBanner.Root>
  )
}

export function Pinned() {
  return (
    <div>
      <Sticky data-testid="strip" data-layer="">
        <Banner bare />
      </Sticky>
      <Sticky data-testid="header" data-layer="" data-height="60">
        Header
      </Sticky>
      <div data-spacer="" />
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id) as HTMLElement
export const item = (value: string) => byId(`item-${value}`)
export const close = (value: string) => byId(`close-${value}`)

export const shown = (container: ParentNode = document) =>
  VALUES.filter((value) => {
    const element = container.querySelector(`[data-testid="item-${value}"]`)
    return element !== null && !element.hasAttribute('hidden')
  })

export const said = () => byId('status').textContent

/** Longer than the focus and enter delays, for what must not happen. */
export const quiet = () => realWait(80)

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export const stored = (key = KEY) => window.localStorage.getItem(key)

export const storedCookie = (key = KEY) => {
  const found = document.cookie.split('; ').find((part) => part.startsWith(`${key}=`))
  return found === undefined ? null : decodeURIComponent(found.slice(key.length + 1))
}

/** What another tab writes, without `setItem`, which a test may watch. */
export function storeInOtherTab(newValue: string | null, key = KEY) {
  if (newValue === null) delete window.localStorage[key]
  else window.localStorage[key] = newValue
}

export async function fromOtherTab(newValue: string | null, key = KEY) {
  await act(async () => {
    storeInOtherTab(newValue, key)
    window.dispatchEvent(
      new StorageEvent('storage', { key, newValue, storageArea: window.localStorage }),
    )
  })
}

export function clearStorage() {
  for (const key of [KEY, DEFAULT_KEY, OTHER_KEY]) {
    window.localStorage.removeItem(key)
    document.cookie = `${key}=; max-age=0; path=/`
  }
}

export function runScript(script: HTMLScriptElement) {
  Object.defineProperty(document, 'currentScript', { value: script, configurable: true })
  try {
    // eslint-disable-next-line no-new-func
    new Function(script.textContent!)()
  } finally {
    delete (document as any).currentScript
  }
}

export function addStyle(css: string) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  return () => style.remove()
}
