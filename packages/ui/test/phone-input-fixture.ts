import { expect, vi } from 'vitest'

export const metadata = {
  US: {
    callingCode: '1',
    internationalPrefix: '011',
    nationalPrefix: '1',
    main: true,
    lengths: [10],
  },
  DE: { callingCode: '49', internationalPrefix: '00', nationalPrefix: '0', lengths: [10, 11] },
  TR: { callingCode: '90', internationalPrefix: '00', nationalPrefix: '0', lengths: [10] },
}

export const countries = ['US', 'DE', 'TR']

export const countryNames: Record<string, string> = {
  US: 'United States',
  DE: 'Germany',
  TR: 'Türkiye',
}

export const triggerLabel = 'Country'

export const searchLabel = 'Search countries'

export type PhoneInputClassNames = Record<
  | 'root'
  | 'trigger'
  | 'flag'
  | 'callingCode'
  | 'icon'
  | 'input'
  | 'positioner'
  | 'popup'
  | 'search'
  | 'empty'
  | 'list'
  | 'item'
  | 'itemIndicator',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function slots(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

/**
 * The closed field: the Root around a Trigger named by the app, showing the flag, the calling
 * code and the chevron of the default country, and the number's `<input type="tel">`; no popup is
 * mounted yet.
 */
export function expectField(classNames: PhoneInputClassNames) {
  expect(classesOf(slot('phone-input')!)).toEqual(sorted(classNames.root))
  const trigger = slot('phone-input-trigger')!
  expect(trigger.tagName).toBe('BUTTON')
  expect(trigger.getAttribute('aria-label')).toBe(triggerLabel)
  expect(classesOf(trigger)).toEqual(sorted(classNames.trigger))
  const flag = trigger.querySelector<HTMLElement>('[data-slot="phone-input-flag"]')!
  expect(flag.textContent).toBe('🇺🇸')
  expect(classesOf(flag)).toEqual(sorted(classNames.flag))
  const code = trigger.querySelector<HTMLElement>('[data-slot="phone-input-calling-code"]')!
  expect(code.textContent).toBe('+1')
  expect(classesOf(code)).toEqual(sorted(classNames.callingCode))
  const icon = trigger.querySelector<HTMLElement>('[data-slot="phone-input-icon"]')!
  expect(classesOf(icon)).toEqual(sorted(classNames.icon))
  expect(icon.querySelector('svg')).not.toBeNull()
  const input = slot('phone-input-input') as HTMLInputElement
  expect(input.tagName).toBe('INPUT')
  expect(input.type).toBe('tel')
  expect(input.getAttribute('autocomplete')).toBe('tel')
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(document.querySelector('[role="listbox"]')).toBeNull()
}

/** A press on the trigger opens the popup. */
export async function openPopup(act: (action: () => void) => unknown = (a) => a()) {
  await act(() => slot('phone-input-trigger')!.click())
  await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull())
}

/**
 * The open popup: the Positioner around the Popup around the Search, the Empty and the List, each
 * with its classes; the List a listbox holding the three countries with the one chosen marked
 * selected and the only one with an indicator.
 */
export function expectPopup(classNames: PhoneInputClassNames) {
  const positioner = slot('phone-input-positioner')!
  const popup = slot('phone-input-popup')!
  const list = slot('phone-input-list')!
  expect(classesOf(positioner)).toEqual(sorted(classNames.positioner))
  expect(classesOf(popup)).toEqual(sorted(classNames.popup))
  expect(popup.parentElement).toBe(positioner)
  const search = slot('phone-input-search') as HTMLInputElement
  expect(search.tagName).toBe('INPUT')
  expect(search.getAttribute('aria-label')).toBe(searchLabel)
  expect(classesOf(search)).toEqual(sorted(classNames.search))
  expect(classesOf(slot('phone-input-empty')!)).toEqual(sorted(classNames.empty))
  expect(list.getAttribute('role')).toBe('listbox')
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  expect(popup.contains(list)).toBe(true)
  const items = slots('phone-input-item')
  expect(items.map((item) => item.getAttribute('role'))).toEqual(['option', 'option', 'option'])
  expect(items.map((item) => item.querySelector('span:not([data-slot])')?.textContent)).toEqual(
    Object.values(countryNames),
  )
  expect(
    items.map((item) => item.querySelector('[data-slot="phone-input-calling-code"]')?.textContent),
  ).toEqual(['+1', '+49', '+90'])
  expect(items.map(classesOf)).toEqual(items.map(() => sorted(classNames.item)))
  expect(items.map((item) => item.getAttribute('aria-selected'))).toEqual([
    'true',
    'false',
    'false',
  ])
  const indicators = slots('phone-input-item-indicator')
  expect(indicators).toHaveLength(1)
  expect(items[0].contains(indicators[0])).toBe(true)
  expect(classesOf(indicators[0])).toEqual(sorted(classNames.itemIndicator))
  expect(indicators[0].querySelector('svg')).not.toBeNull()
}

/** Pressing Germany closes the popup and moves the trigger and the number field to Germany. */
export async function expectPick(act: (action: () => void) => unknown = (a) => a()) {
  const germany = slots('phone-input-item')[1]
  await act(() => germany.click())
  await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).toBeNull())
  const trigger = slot('phone-input-trigger')!
  expect(trigger.querySelector('[data-slot="phone-input-flag"]')!.textContent).toBe('🇩🇪')
  expect(trigger.querySelector('[data-slot="phone-input-calling-code"]')!.textContent).toBe('+49')
  expect(slot('phone-input-input')!.getAttribute('data-country')).toBe('DE')
}
