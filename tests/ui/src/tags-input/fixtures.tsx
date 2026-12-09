import * as React from 'react'
import { TagsInput } from '@base-ui/react/tags-input'
import { Field } from '@base-ui/react/field'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { pasteInto, typeInOneTask } from '../typing'

/** react, vue, svelte */
export const TOPICS = ['react', 'vue', 'svelte'] as const

export interface TopicOptions {
  /** Props of a Tag, by value (every Tag with that value). */
  tagProps?: Record<string, Record<string, any>>
  /** A TagRemove `remove-<value>` in every Tag; on by default. */
  remove?: boolean
  /** A TagEditInput `edit-<value>` in every Tag (rendered by the component only while editing). */
  edit?: boolean
  /** A Clear `clear` ("Clear all") after the Input; its props when an object. */
  clear?: boolean | Record<string, any>
  /** Props of the List; it is named "Topics" unless `listLabel` is `false` or a Field labels it. */
  listProps?: Record<string, any>
  listLabel?: boolean
  inputProps?: Record<string, any>
  /** Wraps the field in a Field.Root `field` with a Field.Label "Topics"; its props when an object. */
  field?: boolean | Record<string, any>
  /** A Field.Description `description` in the Field. */
  description?: boolean
}

/** The key of a Tag: its value, and its occurrence when the value repeats. */
function keysOf(values: readonly string[]) {
  const seen: Record<string, number> = {}
  return values.map((value) => {
    seen[value] = (seen[value] ?? 0) + 1
    return seen[value] === 1 ? value : `${value}#${seen[value]}`
  })
}

/** A Tag per value: one TagContent holding the TagText, the TagEditInput and the TagRemove. */
export function renderTags(values: readonly string[], options: TopicOptions = {}): any[] {
  const keys = keysOf(values)
  return values.map((value, index) => (
    <TagsInput.Tag
      key={keys[index]}
      value={value}
      data-testid={`tag-${keys[index]}`}
      {...options.tagProps?.[value]}
    >
      <TagsInput.TagContent data-testid={`content-${keys[index]}`}>
        <TagsInput.TagText data-testid={`text-${keys[index]}`} />
        {options.edit ? <TagsInput.TagEditInput data-testid={`edit-${keys[index]}`} /> : null}
        {options.remove === false ? null : (
          <TagsInput.TagRemove data-testid={`remove-${keys[index]}`}>×</TagsInput.TagRemove>
        )}
      </TagsInput.TagContent>
    </TagsInput.Tag>
  ))
}

/**
 * The topics field between an optional Before button and an After button. The app renders the
 * Tags from its own copy of the value: controlled by default (`value` and `onValueChange`), or
 * uncontrolled with `uncontrolled` (`defaultValue`, the copy follows `onValueChange`). A canceled
 * change leaves the copy as it was. A `value` in `rootProps` is rendered as given. With
 * `controlledText` the app also holds the Input's text (`inputValue`, `onInputValueChange`).
 */
export function Topics(props: {
  rootProps?: Record<string, any>
  options?: TopicOptions
  tags?: readonly string[]
  uncontrolled?: boolean
  controlledText?: boolean
  before?: boolean
  after?: any
}) {
  const {
    rootProps = {},
    options = {},
    tags = TOPICS,
    uncontrolled = false,
    controlledText = false,
    before = false,
  } = props
  const [value, setValue] = React.useState<string[]>([...tags])
  const [text, setText] = React.useState('')
  const { onValueChange, onInputValueChange, ...other } = rootProps
  const textProps = controlledText
    ? {
        inputValue: text,
        onInputValueChange: (next: string, details: any) => {
          onInputValueChange?.(next, details)
          setText(next)
        },
      }
    : { onInputValueChange }
  const valueProps = uncontrolled ? { defaultValue: [...tags] } : { value }
  const label = options.listLabel === false || options.field ? {} : { 'aria-label': 'Topics' }
  const clearProps = typeof options.clear === 'object' ? options.clear : {}
  const fieldProps = typeof options.field === 'object' ? options.field : {}
  const root = (
    <TagsInput.Root
      data-testid="root"
      {...valueProps}
      onValueChange={(next: string[], details: any) => {
        onValueChange?.(next, details)
        if (!details.isCanceled) {
          setValue(next)
        }
      }}
      {...textProps}
      {...other}
    >
      <TagsInput.List data-testid="list" {...label} {...options.listProps}>
        {renderTags('value' in rootProps ? rootProps.value : value, options)}
      </TagsInput.List>
      <TagsInput.Input data-testid="input" {...options.inputProps} />
      {options.clear ? (
        <TagsInput.Clear data-testid="clear" aria-label="Clear all" {...clearProps} />
      ) : null}
    </TagsInput.Root>
  )
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      {options.field ? (
        <Field.Root data-testid="field" {...fieldProps}>
          <Field.Label data-testid="label">Topics</Field.Label>
          {root}
          {options.description ? (
            <Field.Description data-testid="description">
              Press Enter to add a topic
            </Field.Description>
          ) : null}
        </Field.Root>
      ) : (
        root
      )}
      {props.after ?? <button type="button">After</button>}
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const list = () => screen.getByTestId('list')
export const input = () => screen.getByTestId('input') as HTMLInputElement
export const tag = (key: string) => screen.getByTestId(`tag-${key}`)
export const queryTag = (key: string) => screen.queryByTestId(`tag-${key}`)
export const content = (key: string) => screen.getByTestId(`content-${key}`)
export const text = (key: string) => screen.getByTestId(`text-${key}`)
export const queryText = (key: string) => screen.queryByTestId(`text-${key}`)
export const remove = (key: string) => screen.getByTestId(`remove-${key}`)
export const edit = (key: string) => screen.getByTestId(`edit-${key}`) as HTMLInputElement
export const queryEdit = (key: string) => screen.queryByTestId(`edit-${key}`)
export const clear = () => screen.getByTestId('clear')
export const queryClear = () => screen.queryByTestId('clear')
export const button = (name: string) => screen.getByRole('button', { name })
/** The values the app renders, in order (the text of each row). */
export const tags = () =>
  screen
    .queryAllByRole('row')
    .map((element) => element.querySelector('[data-testid^="text-"]')?.textContent ?? null)
export const status = () => root().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')
/** The visually hidden count text that describes the Input. */
export const count = () =>
  document.getElementById(input().getAttribute('aria-describedby')!.split(' ')[0]) as HTMLElement

/** Moves focus to an element the way a reader's cursor or a script would. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Dispatches `keydown` events on the focused element, one after the other in one task. */
export async function keysInOneTask(...keys: string[]) {
  await act(async () => {
    keys.forEach((key) => {
      ;(document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    })
  })
}

/** A `drop` of `value` as `text/plain`. */
export async function dropOnto(target: HTMLElement, value: string) {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? value : ''),
      types: ['text/plain'],
      files: [],
      dropEffect: 'copy',
    },
  })
  return fireEvent(target, event)
}

/** An `input` event after the text became `value`, as a virtual keyboard sends it (no keydown). */
export async function inputText(
  target: HTMLInputElement,
  value: string,
  init: Record<string, any> = {},
) {
  await fireEvent.input(target, { target: { value }, ...init })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
