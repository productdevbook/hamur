import { expect } from 'vitest'
import { DurationField } from '@base-ui/react/duration-field'
import { act } from '@mui/internal-test-utils'

export function Duration(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  return (
    <DurationField.Root aria-label="Length" locale="en-US" {...rootProps}>
      <DurationField.Input />
      <DurationField.Clear>Clear</DurationField.Clear>
    </DurationField.Root>
  )
}

/** Duration in a form, for the value every adapter submits, with or without a hidden input. */
export function DurationForm(props: { rootProps?: Record<string, any> }) {
  return (
    <form>
      <Duration rootProps={{ name: 'length', ...props.rootProps }} />
    </form>
  )
}

export const submitted = () => new FormData(document.querySelector('form')!).get('length')

export function seg(type: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No segment of type ${type}`)
  }
  return found
}

export const editable = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.dataset.type,
  )

export const texts = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-type]')).map((element) =>
    element.tagName === 'INPUT' ? (element as HTMLInputElement).value : element.textContent,
  )

export const hidden = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!

export async function focus(type: string) {
  await act(() => seg(type).focus())
  expect(seg(type)).toHaveFocus()
}

export async function blur() {
  await act(() => (document.activeElement as HTMLElement).blur())
}

/** The words of an amount with its unit, with plain spaces as the field writes them. */
export const unitText = (
  value: number,
  unit: 'day' | 'hour' | 'minute',
  locale: string,
  unitDisplay: 'short' | 'narrow' | 'long' = 'short',
) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay })
    .format(value)
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/[\u200e\u200f\u061c]/g, '')
