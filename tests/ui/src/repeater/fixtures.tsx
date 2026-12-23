import * as React from 'react'
import * as RepeaterModule from '@base-ui/react/repeater'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Fieldset } from '@base-ui/react/fieldset'
import { Form } from '@base-ui/react/form'
import { act, screen } from '@mui/internal-test-utils'
import { frames, realWait, settle } from '../neutral/timing'

export { perform, realWait, reasons, settle, values } from '../neutral/timing'

export const Repeater = (RepeaterModule as Record<string, any>).Repeater
export const ported = Repeater != null

/** The wait after a change for its message, which follows the focus by 100 ms. */
export const ANNOUNCE = 200

export interface Line {
  id: string
  name?: string
}

export const LINES: Line[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
export const idsOf = (value: readonly unknown[]) => value.map((line) => (line as Line).id)

export interface FixtureProps {
  rootProps?: Record<string, any>
  defaultValue?: readonly Line[]
  name?: string
  fields?: 'text' | 'none'
  radios?: boolean
  undo?: boolean
  add?: boolean
  handles?: boolean
  moveButtons?: boolean
  removeProps?: (line: Line) => Record<string, any>
  nested?: boolean
}

function Row(props: FixtureProps & { line: Line; row: any }) {
  const { line, row, fields = 'text', radios, handles = true, moveButtons = true, nested } = props
  return (
    <Repeater.Item key={row.key} value={line} data-testid={`item-${line.id}`} data-id={line.id}>
      {handles ? <Repeater.Handle data-testid={`handle-${line.id}`}>h</Repeater.Handle> : null}
      {line.name ? <span data-testid={`name-${line.id}`}>{line.name}</span> : null}
      {fields === 'text' ? (
        <Fieldset.Root>
          <Fieldset.Legend>Line {row.index + 1}</Fieldset.Legend>
          <Field.Root name={row.name('price')}>
            <Field.Label>Price</Field.Label>
            <Field.Control required data-testid={`price-${line.id}`} />
            <Field.Error data-testid={`error-${line.id}`} />
          </Field.Root>
          {radios ? (
            <React.Fragment>
              <input
                type="radio"
                name={row.name('kind')}
                value="goods"
                aria-label="Goods"
                data-testid={`goods-${line.id}`}
              />
              <input
                type="radio"
                name={row.name('kind')}
                value="service"
                aria-label="Service"
                data-testid={`service-${line.id}`}
              />
            </React.Fragment>
          ) : null}
        </Fieldset.Root>
      ) : (
        <span>{line.id}</span>
      )}
      {nested ? (
        <RepeaterFixture
          bare
          rootProps={{ name: row.name('taxes') }}
          defaultValue={[{ id: `${line.id}-tax` }]}
        />
      ) : null}
      {moveButtons ? (
        <React.Fragment>
          <Repeater.MoveButton to="previous" data-testid={`previous-${line.id}`}>
            up
          </Repeater.MoveButton>
          <Repeater.MoveButton to="next" data-testid={`next-${line.id}`}>
            down
          </Repeater.MoveButton>
        </React.Fragment>
      ) : null}
      <Repeater.Remove data-testid={`remove-${line.id}`} {...props.removeProps?.(line)}>
        remove
      </Repeater.Remove>
    </Repeater.Item>
  )
}

export function RepeaterFixture(props: FixtureProps & { bare?: boolean }) {
  const { rootProps = {}, defaultValue = LINES, undo = true, add = true, bare = false } = props
  const next = React.useRef(0)
  const suffix = bare ? '-inner' : ''
  return (
    <Repeater.Root
      data-testid={`root${suffix}`}
      {...(rootProps.value === undefined ? { defaultValue } : {})}
      createItem={() => {
        next.current += 1
        return { id: `new${next.current}` }
      }}
      {...('name' in rootProps ? {} : { name: props.name ?? 'lines' })}
      {...rootProps}
    >
      <Repeater.List data-testid={`list${suffix}`}>
        {(line: Line, row: any) => (
          <Row
            key={row.key}
            {...props}
            nested={bare ? false : props.nested}
            line={line}
            row={row}
          />
        )}
      </Repeater.List>
      {add && !bare ? <Repeater.Add data-testid="add">add</Repeater.Add> : null}
      {undo && !bare ? <Repeater.Undo data-testid="undo">undo</Repeater.Undo> : null}
    </Repeater.Root>
  )
}

export function Basic(props: FixtureProps) {
  return (
    <div>
      <button type="button" data-testid="outside">
        outside
      </button>
      <RepeaterFixture {...props} />
    </div>
  )
}

export function Rtl(props: FixtureProps) {
  return (
    <DirectionProvider direction="rtl">
      <RepeaterFixture {...props} rootProps={{ orientation: 'horizontal', ...props.rootProps }} />
    </DirectionProvider>
  )
}

export function InFieldset(props: FixtureProps & { disabled?: boolean }) {
  const { disabled = true, ...rest } = props
  return (
    <Fieldset.Root disabled={disabled}>
      <RepeaterFixture {...rest} />
    </Fieldset.Root>
  )
}

export interface ControlledProps extends FixtureProps {
  initial?: readonly Line[]
  next?: readonly Line[]
  frozen?: boolean
  onValueChange?: (value: Line[], details: any) => void
  remote?: { current: ((value: readonly Line[]) => void) | null }
}

export function Controlled(props: ControlledProps) {
  const { initial = LINES, frozen, onValueChange, remote, ...rest } = props
  const [value, setValue] = React.useState<readonly Line[]>(initial)
  if (remote) remote.current = setValue
  return (
    <RepeaterFixture
      {...rest}
      rootProps={{
        value,
        onValueChange: (nextValue: Line[], details: any) => {
          onValueChange?.(nextValue, details)
          if (!frozen && !details.isCanceled) setValue(nextValue)
        },
        ...rest.rootProps,
      }}
    />
  )
}

export interface InFormProps extends ControlledProps {
  controlled?: boolean
  errors?: Record<string, string>
  submitAction?: (values: Record<string, unknown>) => unknown
  onFormSubmit?: (values: Record<string, unknown>) => void
}

export function InForm(props: InFormProps) {
  const { errors, onFormSubmit, submitAction, controlled, ...rest } = props
  return (
    <Form
      data-testid="form"
      errors={errors}
      onFormSubmit={onFormSubmit}
      submitAction={submitAction}
    >
      {controlled ? <Controlled {...rest} /> : <RepeaterFixture {...rest} />}
      <button type="submit" data-testid="submit">
        submit
      </button>
      <button type="reset" data-testid="reset">
        reset
      </button>
    </Form>
  )
}

export interface Team extends Line {
  members: readonly Line[]
}

const TEAMS: Team[] = [
  { id: 'a', members: [{ id: 'a1' }, { id: 'a2' }] },
  { id: 'b', members: [{ id: 'b1' }, { id: 'b2' }] },
]

/** Rows of rows with one controlled value, so that one update changes both. */
export function Teams(props: {
  errors: Record<string, string>
  remote: { current: ((value: readonly Team[]) => void) | null }
}) {
  const { errors, remote } = props
  const [teams, setTeams] = React.useState<readonly Team[]>(TEAMS)
  remote.current = setTeams
  const membersOf = (id: string) => teams.find((team) => team.id === id)?.members
  return (
    <Form errors={errors}>
      <Repeater.Root name="teams" value={teams} data-testid="root">
        <Repeater.List data-testid="list">
          {(team: Team, row: any) => (
            <Repeater.Item key={row.key} value={team} data-id={team.id}>
              <Repeater.Root name={row.name('members')} value={membersOf(team.id)}>
                <Repeater.List>
                  {(member: Line, inner: any) => (
                    <Repeater.Item key={inner.key} value={member}>
                      <Field.Root name={inner.name('email')}>
                        <Field.Control data-testid={`email-${member.id}`} />
                        <Field.Error data-testid={`error-${member.id}`} />
                      </Field.Root>
                    </Repeater.Item>
                  )}
                </Repeater.List>
              </Repeater.Root>
            </Repeater.Item>
          )}
        </Repeater.List>
      </Repeater.Root>
    </Form>
  )
}

export const el = (testId: string) => screen.getByTestId(testId) as HTMLElement
export const query = (testId: string) => screen.queryByTestId(testId)
export const input = (testId: string) => screen.getByTestId(testId) as HTMLInputElement
export const root = () => el('root')
export const list = () => el('list')

const rows = () =>
  Array.from(list().children).filter((each) => each.tagName === 'LI') as HTMLElement[]
/** The ids of the rows that are shown, in the order of the page. */
export const order = () =>
  rows()
    .filter((each) => !each.hasAttribute('data-removed'))
    .map((each) => each.getAttribute('data-id'))

export const statusRegion = () => root().querySelector(':scope > [role="status"]') as HTMLElement
export const announced = () => (statusRegion().textContent ?? '').replace(/\u2060/g, '')

export const description = (element: HTMLElement) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ')

export const entries = () =>
  Array.from(new FormData(el('form') as HTMLFormElement)).map(
    ([name, value]) => `${name}=${String(value)}`,
  )

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Waits for the render, the focus that follows it and the frame that settles a change. */
export async function commit() {
  await settle()
  await frames(2)
}

/** Focuses and clicks, as a keyboard press of a button does. */
export async function press(element: HTMLElement) {
  await act(async () => {
    element.focus()
    element.click()
  })
  await commit()
}

export async function type(testId: string, value: string) {
  const element = input(testId)
  await act(async () => {
    element.focus()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    set.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await settle()
}

export async function said() {
  await realWait(ANNOUNCE)
  return announced()
}
