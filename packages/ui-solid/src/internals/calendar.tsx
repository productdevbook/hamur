import {
  createComponent,
  createContext,
  createEffect,
  createRenderEffect,
  For,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  CalendarFieldLink,
  calendarHiddenInputs,
  calendarModel,
  calendarStatus,
  calendarTags,
} from '@hamur/ui-dom/calendar-primitive'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../direction-provider'
import { useFieldsetContext } from '../fieldset/context'
import { useFieldContext, useFormContext, useLabelableContext } from './field'
import { useBaseUiId } from './ids'
import { createParts, usePart, useSelect } from './primitive'
import type { RootCapability } from './primitive'
import { getHiddenInputType } from './popups/valuePopup'

/**
 * The instance of the calendar the parts are placed in. The six calendars share their parts, so
 * the six Roots provide it.
 */
export const CalendarContext = createContext<AnyInstance | null>(null)

export function useCalendarInstance() {
  const instance = useContext(CalendarContext)
  if (!instance) {
    throw new Error(
      'Base UI: CalendarRootContext is missing. Calendar parts must be placed within <Calendar.Root>, <RangeCalendar.Root>, <MonthCalendar.Root>, <MonthRangeCalendar.Root>, <YearCalendar.Root> or <YearRangeCalendar.Root>.',
    )
  }
  return instance
}

export const selectCalendarModel = (state: unknown, options: unknown) =>
  calendarModel(state, options)
export const selectCalendarLocale = (state: unknown, options: unknown) =>
  calendarModel(state, options).locale
const selectValue = (state: { value: unknown }) => state.value
const selectStatus = (state: unknown, options: unknown) => calendarStatus(state, options)
const selectInputType = (state: unknown, options: unknown) =>
  calendarHiddenInputs(state, options).input.type
const selectEntries = (state: unknown, options: unknown) =>
  calendarHiddenInputs(state, options)
    .entries.map((entry) => entry.key)
    .join('\n')

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: unknown
  type: string | undefined
}) {
  const { validation } = useFieldContext()
  const type = useSelect(props.instance, selectInputType)
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(
    props.instance,
    'hiddenInput',
    {
      get ref() {
        return [validation.inputRef, props.inputRef] as never
      },
      get type() {
        return type() === undefined ? props.type : undefined
      },
    },
    'input',
  )
}

function EndInput(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'endInput', {}, 'input')
}

function Entries(props: { instance: AnyInstance }) {
  const entries = useSelect(props.instance, selectEntries)
  const keys = () => {
    const list = entries()
    return list ? list.split('\n') : []
  }
  return (
    <For each={keys()}>
      {(entry) => usePart(props.instance, 'entry', { key: entry, partKey: entry }, 'input')}
    </For>
  )
}

/** The range announcements. */
function Status(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectStatus)
  return usePart(
    props.instance,
    'status',
    {
      get children() {
        return text()
      },
    },
    'span',
  )
}

/** The Root's Field side, the parts' instance, and the hidden inputs and status after it. */
const calendarCapability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const value = useSelect(instance, selectValue)
  const link = new CalendarFieldLink(instance)
  const id = useBaseUiId(() => props.id as string | undefined)
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
    get legendId() {
      return fieldset?.legendId
    },
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, input.id, undefined),
        labelable.labelId,
        describedBy(),
        input.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        value(),
        input.id,
        options.name,
        options.disabled,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        input.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  const rest = omit(props, 'inputRef')
  return {
    props: merge(rest, {
      get children() {
        return (state: unknown) =>
          createComponent(CalendarContext, {
            value: instance,
            get children() {
              const children = props.children
              return typeof children === 'function' && children.length
                ? (children as (state: unknown) => JSX.Element)(state)
                : (children as JSX.Element)
            },
          })
      },
    }),
    after: () => [
      createComponent(HiddenInput, {
        instance,
        get inputRef() {
          return props.inputRef
        },
        get type() {
          return getHiddenInputType(
            field.provided,
            field.name ?? (options.name as string | undefined),
            undefined,
            Boolean(options.required),
            props.inputRef,
          )
        },
      }),
      createComponent(EndInput, { instance }),
      createComponent(Entries, { instance }),
      createComponent(Status, { instance }),
    ],
  }
}

const roots = new Map<Primitive, (props: Record<string, unknown>) => JSX.Element>()

/** The Root of a calendar's primitive, with the renderer's text direction. */
export function createCalendarRoot(primitive: Primitive) {
  let root = roots.get(primitive)
  if (!root) {
    root = (
      createParts(primitive, { root: calendarTags.root }, calendarCapability, (props) => {
        const direction = useDirection()
        return () => ({
          direction: direction(),
          valueWithoutHandler: props.value !== undefined && props.onValueChange === undefined,
        })
      }) as unknown as { Root: (props: Record<string, unknown>) => JSX.Element }
    ).Root
    roots.set(primitive, root)
  }
  return root
}
