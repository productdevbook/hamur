import { expect, vi } from 'vitest'

export const triggerLabel = 'Delete project'

export const title = 'Delete this project?'

export const description = 'Its files and history are removed for everyone on the team.'

export type PopconfirmClassNames = Record<
  | 'positioner'
  | 'popup'
  | 'arrow'
  | 'header'
  | 'title'
  | 'description'
  | 'footer'
  | 'cancel'
  | 'confirm',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function part(name: string) {
  return vi.waitFor(() => {
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

/**
 * The open popconfirm: each part's classes (as sets, since Angular writes them one by one), the
 * popup an `alertdialog` named by its Title and described by its Description in a Positioner with
 * `popover`'s classes, the Arrow hidden from assistive technology, and the Footer holding Cancel
 * and Confirm as buttons.
 */
export async function expectPopconfirm(classNames: PopconfirmClassNames) {
  const popup = await part('popconfirm-popup')
  expect(classesOf(popup)).toEqual(sorted(classNames.popup))
  expect(popup.getAttribute('role')).toBe('alertdialog')
  expect(popup.hasAttribute('data-open')).toBe(true)

  const positioner = slot('popconfirm-positioner')!
  expect(classesOf(positioner)).toEqual(sorted(classNames.positioner))
  expect(popup.parentElement).toBe(positioner)

  const arrow = slot('popconfirm-arrow')!
  expect(classesOf(arrow)).toEqual(sorted(classNames.arrow))
  expect(arrow.getAttribute('aria-hidden')).toBe('true')
  expect(arrow.getAttribute('data-side')).toBe(popup.getAttribute('data-side'))

  const header = slot('popconfirm-header')!
  expect(classesOf(header)).toEqual(sorted(classNames.header))

  const heading = slot('popconfirm-title')!
  expect(heading.tagName).toBe('H2')
  expect(classesOf(heading)).toEqual(sorted(classNames.title))
  expect(heading.textContent).toBe(title)
  const text = slot('popconfirm-description')!
  expect(classesOf(text)).toEqual(sorted(classNames.description))
  expect(text.textContent).toBe(description)
  await vi.waitFor(() => {
    expect(popup.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(popup.getAttribute('aria-describedby')).toBe(text.id)
  })

  const footer = slot('popconfirm-footer')!
  expect(classesOf(footer)).toEqual(sorted(classNames.footer))
  const cancel = slot('popconfirm-cancel')!
  const confirm = slot('popconfirm-confirm')!
  expect(cancel.parentElement).toBe(footer)
  expect(confirm.parentElement).toBe(footer)
  expect(classesOf(cancel)).toEqual(sorted(classNames.cancel))
  expect(classesOf(confirm)).toEqual(sorted(classNames.confirm))
  expect([cancel.tagName, confirm.tagName]).toEqual(['BUTTON', 'BUTTON'])
  expect([cancel.textContent, confirm.textContent]).toEqual(['Cancel', 'Delete'])
}

/** A press on the trigger opens the popup; a press on Confirm calls `onConfirm` and closes it. */
export async function expectConfirmCloses(
  onConfirm: ReturnType<typeof vi.fn>,
  press: (action: () => void) => unknown = (action) => action(),
) {
  const trigger = slot('popconfirm-trigger')!
  expect(slot('popconfirm-popup')).toBe(null)
  expect(trigger.hasAttribute('data-popup-open')).toBe(false)
  await press(() => trigger.click())
  const popup = await part('popconfirm-popup')
  expect(popup.hasAttribute('data-open')).toBe(true)
  expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  await press(() => slot('popconfirm-confirm')!.click())
  await vi.waitFor(() => expect(slot('popconfirm-popup')).toBe(null))
  expect(onConfirm).toHaveBeenCalledTimes(1)
}
