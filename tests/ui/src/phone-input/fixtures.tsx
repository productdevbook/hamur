import * as React from 'react'
import * as PhoneInputModule from '@base-ui/react/phone-input'
import { Field } from '@base-ui/react/field'
import { act, screen } from '@mui/internal-test-utils'
import { metadata } from '../../../../packages/ui-core/test/phone-input-fixture'

export { reasons, settle, tick, values } from '../neutral/timing'
export { beforeInput, inputOnly, paste, pressDelete, typeKeys } from '../masked-input/fixtures'
export { metadata }

/**
 * Shared by the Phone Input suite. Upstream has no phone input: the decision of
 * `docs/design/log/phone-input-research.md` (section 7) is the spec. The numbering data is the
 * thirteen regions of the core suite's fixture, as `@hamur/phone-data` generates them.
 *
 * Elements are found by `data-testid`: `root`, `trigger`, `flag`, `calling-code`, `value`,
 * `outside-code`, `input`, `popup`, `search`, `list`, `item-<region>`, `empty`.
 */
export const PhoneInput = (PhoneInputModule as any).PhoneInput
export const ported = PhoneInput != null

export interface FixtureProps {
  rootProps?: Record<string, any>
  field?: boolean
  outsideCode?: boolean
  errors?: boolean
}

export function PhoneFixture(props: FixtureProps) {
  const { rootProps = {}, field = true, outsideCode = false, errors = false } = props
  const phone = (
    <PhoneInput.Root data-testid="root" name="phone" metadata={metadata} locale="en" {...rootProps}>
      <PhoneInput.Trigger data-testid="trigger" aria-label="Country">
        <PhoneInput.Flag data-testid="flag" />
        <PhoneInput.Value data-testid="value" placeholder="Country" />
        <PhoneInput.CallingCode data-testid="calling-code" />
        <PhoneInput.Icon />
      </PhoneInput.Trigger>
      {outsideCode ? <PhoneInput.CallingCode data-testid="outside-code" /> : null}
      <PhoneInput.Input data-testid="input" {...(field ? {} : { 'aria-label': 'Phone' })} />
      <PhoneInput.Portal>
        <PhoneInput.Positioner>
          <PhoneInput.Popup data-testid="popup">
            <PhoneInput.Search data-testid="search" aria-label="Search countries" />
            <PhoneInput.Empty data-testid="empty">No country found</PhoneInput.Empty>
            <PhoneInput.List data-testid="list">
              {(region: string) => (
                <PhoneInput.Item key={region} value={region} data-testid={`item-${region}`}>
                  <PhoneInput.Flag />
                  {region}
                  <PhoneInput.CallingCode />
                </PhoneInput.Item>
              )}
            </PhoneInput.List>
          </PhoneInput.Popup>
        </PhoneInput.Positioner>
      </PhoneInput.Portal>
    </PhoneInput.Root>
  )
  if (!field) {
    return phone
  }
  return (
    <Field.Root data-testid="field">
      <Field.Label data-testid="label">Phone</Field.Label>
      {phone}
      {errors ? (
        <Field.Error match="patternMismatch" data-testid="error-pattern">
          Not a possible number
        </Field.Error>
      ) : null}
    </Field.Root>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const input = () => byTestId('input') as HTMLInputElement
export const hidden = () =>
  byTestId('root').querySelector(
    'input[aria-hidden="true"]:not([type="hidden"])',
  ) as HTMLInputElement

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function click(element: HTMLElement) {
  await act(async () => {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))
    element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}
