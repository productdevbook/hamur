import * as React from 'react'
import * as PaymentCardModule from '@base-ui/react/payment-card'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { screen } from '@mui/internal-test-utils'

export const PaymentCard = (PaymentCardModule as Record<string, any>).PaymentCard
export const ported = PaymentCard != null

export const VISA = '4111111111111111'
export const VISA_19 = '4111111111111111110'
export const AMEX = '378282246310005'
export const MASTERCARD = '5555555555554444'

export interface CardProps {
  rootProps?: Record<string, any>
  numberProps?: Record<string, any>
  expiryProps?: Record<string, any>
  cvcProps?: Record<string, any>
  fieldProps?: Record<string, any>
  /** Gives each Field a name, so the card is submitted. */
  named?: boolean
  /** A cardholder name field between the number and the expiry. */
  holder?: boolean
  formProps?: Record<string, any>
}

export function Card(props: CardProps) {
  const {
    rootProps,
    numberProps,
    expiryProps,
    cvcProps,
    fieldProps,
    named = false,
    holder = false,
    formProps,
  } = props

  const field = (id: string, label: string, control: React.ReactNode, hint: React.ReactNode) => (
    <Field.Root
      key={id}
      {...(named ? { name: id } : {})}
      {...fieldProps}
      data-testid={`${id}-field`}
    >
      <Field.Label>{label}</Field.Label>
      {control}
      <Field.Description data-testid={`${id}-description`}>{hint}</Field.Description>
      <Field.Error match="valueMissing" data-testid={`${id}-missing`}>
        Required
      </Field.Error>
      <Field.Error match="patternMismatch" data-testid={`${id}-incomplete`}>
        Incomplete
      </Field.Error>
      <Field.Error match="customError" data-testid={`${id}-custom`} />
    </Field.Root>
  )

  return (
    <Form data-testid="form" {...formProps}>
      <PaymentCard.Root data-testid="root" {...rootProps}>
        {field(
          'number',
          'Card number',
          <PaymentCard.Number data-testid="number" {...numberProps} />,
          <PaymentCard.Brand data-testid="brand" />,
        )}
        {holder ? (
          <Field.Root>
            <Field.Label>Name on card</Field.Label>
            <Field.Control data-testid="holder" autoComplete="cc-name" />
          </Field.Root>
        ) : null}
        {field(
          'expiry',
          'Expiry date (MM/YY)',
          <PaymentCard.Expiry data-testid="expiry" {...expiryProps} />,
          'As printed on the card',
        )}
        {field(
          'cvc',
          'Security code',
          <PaymentCard.Cvc data-testid="cvc" {...cvcProps} />,
          'On the back of the card',
        )}
      </PaymentCard.Root>
      <button type="submit" data-testid="submit">
        Pay
      </button>
      <button type="reset" data-testid="reset">
        Reset
      </button>
    </Form>
  )
}

export interface ControlledCardProps extends CardProps {
  onNumberChange?: (value: string, details: any) => void
  /** Ignores every change. */
  frozen?: boolean
  initial?: string
}

export function ControlledNumber(props: ControlledCardProps) {
  const { onNumberChange, frozen = false, initial = '', numberProps, ...rest } = props
  const [value, setValue] = React.useState(initial)
  return (
    <React.Fragment>
      <button type="button" data-testid="set-amex" onClick={() => setValue(AMEX)}>
        Use a saved card
      </button>
      <Card
        {...rest}
        numberProps={{
          ...numberProps,
          value,
          onValueChange: (next: string, details: any) => {
            onNumberChange?.(next, details)
            if (!frozen) {
              setValue(next)
            }
          },
        }}
      />
    </React.Fragment>
  )
}

export const get = (testId: string) => screen.getByTestId(testId)
export const queryError = (testId: string) => screen.queryByTestId(testId)
export const inputOf = (testId: string) => screen.getByTestId(testId) as HTMLInputElement
export const number = () => inputOf('number')
export const expiry = () => inputOf('expiry')
export const cvc = () => inputOf('cvc')
export const brand = () => get('brand')
export const root = () => get('root')
export const form = () => get('form') as HTMLFormElement
export const hiddenOf = (input: HTMLInputElement) => input.nextElementSibling as HTMLInputElement
export const entries = () => Array.from(new FormData(form()).entries())

export const month = (offset: number) => {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  return `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getFullYear()).slice(2)}`
}
