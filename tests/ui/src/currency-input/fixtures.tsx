import * as React from 'react'
import * as CurrencyInputModule from '@base-ui/react/currency-input'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { act, screen } from '@mui/internal-test-utils'

export { reasons, settle, tick, useWarningClock, values } from '../neutral/timing'
export {
  afterTasks,
  beforeInput,
  blur,
  composition,
  details,
  dispatchBeforeInput,
  edit,
  entries,
  focus,
  inputOnly,
  keyDown,
  paste,
  pressDelete,
  redoKeys,
  resetForm,
  select,
  selection,
  setNativeValue,
  transferOf,
  typeKeys,
  undoKeys,
} from '../masked-input/fixtures'

export const CurrencyInput = (CurrencyInputModule as Record<string, any>).CurrencyInput
export const ported = CurrencyInput != null

export const MINUS = '\u2212'

export interface MoneySpec {
  currency: string
  locale: string
  format?: Record<string, unknown>
}

export const SPECS = {
  Price: { currency: 'USD', locale: 'en-US' },
  Amount: { currency: 'USD', locale: 'en-US' },
  Euro: { currency: 'EUR', locale: 'de-DE' },
  Franc: { currency: 'CHF', locale: 'de-CH' },
  Guilder: { currency: 'EUR', locale: 'nl-NL' },
  Yen: { currency: 'JPY', locale: 'ja-JP' },
  Dinar: { currency: 'KWD', locale: 'en-US' },
  Rupee: { currency: 'INR', locale: 'en-IN' },
  Real: { currency: 'BRL', locale: 'pt-BR' },
  Arabic: { currency: 'EGP', locale: 'ar-EG' },
  Shekel: { currency: 'ILS', locale: 'he-IL' },
} satisfies Record<string, MoneySpec>

const exact = (value: string) => value as unknown as number

const withMinus = (text: string) => text.replace(/-/g, MINUS)

function currencyOptions(spec: MoneySpec, fractionDigits?: number): Intl.NumberFormatOptions {
  return {
    style: 'currency',
    currency: spec.currency,
    ...(spec.format as Intl.NumberFormatOptions | undefined),
    ...(fractionDigits === undefined
      ? {}
      : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }),
  }
}

export function moneyParts(spec: MoneySpec, value: string, fractionDigits?: number) {
  return new Intl.NumberFormat(spec.locale, currencyOptions(spec, fractionDigits))
    .formatToParts(exact(value))
    .map((part) => ({ type: part.type, value: withMinus(part.value) }))
}

export function money(spec: MoneySpec, value: string, fractionDigits?: number) {
  return withMinus(
    new Intl.NumberFormat(spec.locale, currencyOptions(spec, fractionDigits)).format(exact(value)),
  )
}

export function withMark(spec: MoneySpec, integer: string) {
  return moneyParts(spec, `${integer}.0`, 1)
    .filter((part) => part.type !== 'fraction')
    .map((part) => part.value)
    .join('')
}

const SPACES = /^[\s\u00a0\u202f]+$/

export function outsideText(spec: MoneySpec, value: string, fractionDigits?: number) {
  const list = moneyParts(spec, value, fractionDigits)
  const index = list.findIndex((part) => part.type === 'currency')
  const after = list[index + 1]
  const before = list[index - 1]
  const drop = new Set([index])
  if (after?.type === 'literal' && SPACES.test(after.value)) {
    drop.add(index + 1)
  } else if (before?.type === 'literal' && SPACES.test(before.value)) {
    drop.add(index - 1)
  }
  return list
    .filter((_, position) => !drop.has(position))
    .map((part) => part.value)
    .join('')
}

export function symbolOf(spec: MoneySpec, value = '1') {
  return moneyParts(spec, value).find((part) => part.type === 'currency')?.value ?? ''
}

export function sideOf(spec: MoneySpec) {
  const list = moneyParts(spec, '1')
  const currency = list.findIndex((part) => part.type === 'currency')
  const integer = list.findIndex((part) => part.type === 'integer')
  return currency < integer ? 'inline-start' : 'inline-end'
}

export function plainText(locale: string, value: string, fractionDigits: number) {
  return withMinus(
    new Intl.NumberFormat(locale, {
      useGrouping: false,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(exact(value)),
  )
}

const DIGIT = /\p{Nd}/u

export function afterDigit(text: string, count: number) {
  let seen = 0
  for (let index = 0; index < text.length; index += 1) {
    if (DIGIT.test(text[index])) {
      seen += 1
      if (seen === count) {
        return index + 1
      }
    }
  }
  return -1
}

export function digitsBefore(text: string, offset: number) {
  return Array.from(text.slice(0, offset)).filter((char) => DIGIT.test(char)).length
}

export interface FixtureProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  symbolProps?: Record<string, any>
  fieldProps?: Record<string, any>
  spec?: MoneySpec
  symbol?: boolean
  field?: boolean
  label?: string
  description?: string | null
  errors?: boolean
  form?: 'native' | 'base' | false
  formProps?: Record<string, any>
  suffix?: string
  name?: string
}

export function CurrencyFixture(props: FixtureProps) {
  const {
    rootProps = {},
    inputProps = {},
    symbolProps = {},
    fieldProps = {},
    symbol = false,
    field = true,
    label = 'Amount',
    description = null,
    errors = false,
    form = false,
    formProps = {},
    suffix = '',
    name = 'amount',
  } = props
  const spec: MoneySpec = props.spec ?? SPECS.Amount

  const currency = (
    <CurrencyInput.Root
      data-testid={`root${suffix}`}
      name={name}
      currency={spec.currency}
      locale={spec.locale}
      {...(spec.format ? { format: spec.format } : {})}
      {...rootProps}
    >
      {symbol ? <CurrencyInput.Symbol data-testid={`symbol${suffix}`} {...symbolProps} /> : null}
      <CurrencyInput.Input data-testid={`input${suffix}`} {...inputProps} />
    </CurrencyInput.Root>
  )

  const content = field ? (
    <Field.Root data-testid={`field${suffix}`} {...fieldProps}>
      <Field.Label data-testid={`label${suffix}`}>{label}</Field.Label>
      {currency}
      {description == null ? null : (
        <Field.Description data-testid={`description${suffix}`}>{description}</Field.Description>
      )}
      {errors ? (
        <React.Fragment>
          <Field.Error match="valueMissing" data-testid={`error-missing${suffix}`}>
            Enter a price
          </Field.Error>
          <Field.Error match="rangeUnderflow" data-testid={`error-under${suffix}`}>
            Enter at least $1.00
          </Field.Error>
          <Field.Error match="rangeOverflow" data-testid={`error-over${suffix}`}>
            Enter at most $5,000.00
          </Field.Error>
        </React.Fragment>
      ) : null}
    </Field.Root>
  ) : (
    currency
  )

  const around = (
    <React.Fragment>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      {content}
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </React.Fragment>
  )

  if (form === 'base') {
    return (
      <Form data-testid={`form${suffix}`} {...formProps}>
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </Form>
    )
  }
  if (form === 'native') {
    return (
      <form
        data-testid={`form${suffix}`}
        onSubmit={(event: any) => event.preventDefault()}
        {...formProps}
      >
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </form>
    )
  }
  return <div>{around}</div>
}

export function Price(props: FixtureProps) {
  return (
    <CurrencyFixture
      spec={SPECS.Price}
      label="Price"
      description="In US dollars"
      name="price"
      {...props}
      rootProps={{ min: '0', ...props.rootProps }}
    />
  )
}

export function Amount(props: FixtureProps) {
  return <CurrencyFixture spec={SPECS.Amount} {...props} />
}

const localeFixture = (spec: MoneySpec, label: string) =>
  function LocaleFixture(props: FixtureProps) {
    return <CurrencyFixture spec={spec} label={label} {...props} />
  }

export const Euro = localeFixture(SPECS.Euro, 'Betrag')
export const Franc = localeFixture(SPECS.Franc, 'Betrag')
export const Guilder = localeFixture(SPECS.Guilder, 'Bedrag')
export const Dinar = localeFixture(SPECS.Dinar, 'Amount')
export const Rupee = localeFixture(SPECS.Rupee, 'Amount')
export const Real = localeFixture(SPECS.Real, 'Valor')
export const Arabic = localeFixture(SPECS.Arabic, 'المبلغ')
export const Shekel = localeFixture(SPECS.Shekel, 'סכום')

export function Yen(props: FixtureProps) {
  return (
    <CurrencyFixture
      spec={SPECS.Yen}
      label="金額"
      {...props}
      rootProps={{ min: '0', ...props.rootProps }}
    />
  )
}

export const ACCOUNTING: MoneySpec = { ...SPECS.Amount, format: { currencySign: 'accounting' } }

export function Accounting(props: FixtureProps) {
  return (
    <CurrencyFixture
      spec={ACCOUNTING}
      description="Negative amounts are shown in parentheses"
      {...props}
    />
  )
}

export function Big(props: FixtureProps) {
  return <Amount {...props} />
}

export interface ControlledProps extends FixtureProps {
  initial?: unknown
  next?: unknown
  frozen?: boolean
  onValueChange?: (value: string | null, details: any) => void
}

export function Controlled(props: ControlledProps) {
  const { initial = null, next = '12.5', frozen = false, onValueChange, ...rest } = props
  const [value, setValue] = React.useState<unknown>(initial)
  const [revision, setRevision] = React.useState(0)
  return (
    <div data-revision={revision}>
      <button type="button" data-testid="set-value" onClick={() => setValue(next)}>
        Set value
      </button>
      <button
        type="button"
        data-testid="rerender"
        onClick={() => setRevision((current: number) => current + 1)}
      >
        Rerender
      </button>
      <CurrencyFixture
        {...rest}
        rootProps={{
          value,
          onValueChange: (nextValue: string | null, details: any) => {
            onValueChange?.(nextValue, details)
            if (!frozen && !details.isCanceled) {
              setValue(nextValue)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export const SWITCH_CURRENCIES = ['USD', 'EUR', 'JPY', 'KWD']
export const SWITCH_LOCALES = ['en-US', 'de-DE']

export function Switch(props: FixtureProps & { format?: Record<string, unknown> }) {
  const { format, ...rest } = props
  const [currency, setCurrency] = React.useState('USD')
  const [locale, setLocale] = React.useState('en-US')
  return (
    <div>
      <select
        data-testid="currency"
        aria-label="Currency"
        autoComplete="transaction-currency"
        value={currency}
        onChange={(event: any) => setCurrency(event.target.value)}
      >
        {SWITCH_CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
      <select
        data-testid="locale"
        aria-label="Locale"
        value={locale}
        onChange={(event: any) => setLocale(event.target.value)}
      >
        {SWITCH_LOCALES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
      <CurrencyFixture {...rest} spec={{ currency, locale, ...(format ? { format } : {}) }} />
    </div>
  )
}

const selectValueSetter = Object.getOwnPropertyDescriptor(
  HTMLSelectElement.prototype,
  'value',
)!.set!

export async function choose(testId: 'currency' | 'locale', value: string) {
  const element = screen.getByTestId(testId) as HTMLSelectElement
  await act(async () => {
    selectValueSetter.call(element, value)
    element.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

export function Fixed(props: FixtureProps) {
  return <Amount {...props} rootProps={{ fixedDecimalEntry: true, ...props.rootProps }} />
}

export function BlurFormat(props: FixtureProps) {
  return <Amount {...props} rootProps={{ formatOnBlur: true, ...props.rootProps }} />
}

export function Outside(props: FixtureProps) {
  return (
    <CurrencyFixture
      label="Amount (USD)"
      symbol
      {...props}
      rootProps={{ currencyPlacement: 'outside', ...props.rootProps }}
    />
  )
}

export function OutsideEuro(props: FixtureProps) {
  return <Outside spec={SPECS.Euro} label="Betrag (EUR)" {...props} />
}

export function InForm(props: FixtureProps) {
  return (
    <Price form="native" {...props} rootProps={{ defaultValue: '1234.5', ...props.rootProps }} />
  )
}

export function Range(props: FixtureProps) {
  return (
    <Price
      form="base"
      errors
      {...props}
      rootProps={{ required: true, min: '1', max: '5000', ...props.rootProps }}
    />
  )
}

export function ReadOnly(props: FixtureProps) {
  return <Price {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

export function Disabled(props: FixtureProps) {
  return <Price {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export const FLEX_ROOT = { display: 'flex', alignItems: 'center', width: '320px' }

export function Rtl(props: { shekel?: FixtureProps; outside?: FixtureProps }) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl" data-testid="page">
        <Shekel {...props.shekel} />
        <Outside
          suffix="-outside"
          {...props.outside}
          rootProps={{ style: FLEX_ROOT, ...props.outside?.rootProps }}
        />
      </div>
    </DirectionProvider>
  )
}

export function Two(props: { first?: FixtureProps; second?: FixtureProps }) {
  return (
    <div>
      <InForm {...props.first} />
      <InForm suffix="-2" {...props.second} />
    </div>
  )
}

export function Toggled(props: FixtureProps) {
  const [shown, setShown] = React.useState(true)
  return (
    <div>
      <button
        type="button"
        data-testid="toggle"
        onClick={() => setShown((current: boolean) => !current)}
      >
        Toggle
      </button>
      {shown ? <Amount {...props} /> : null}
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const input = (suffix = '') => screen.getByTestId(`input${suffix}`) as HTMLInputElement
export const symbolPart = (suffix = '') => screen.getByTestId(`symbol${suffix}`)
export const field = (suffix = '') => screen.getByTestId(`field${suffix}`)
export const label = (suffix = '') => screen.getByTestId(`label${suffix}`)
export const description = (suffix = '') => screen.getByTestId(`description${suffix}`)
export const form = (suffix = '') => screen.getByTestId(`form${suffix}`) as HTMLFormElement
export const hidden = (suffix = '') => root(suffix).lastElementChild as HTMLInputElement
