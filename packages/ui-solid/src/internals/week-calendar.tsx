import {
  createComponent,
  createContext,
  createEffect,
  createRenderEffect,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  WeekCalendarFieldLink,
  weekCalendarModel,
  weekCalendarPrimitive,
  weekCalendarStatus,
  weekCalendarTags,
} from '@hamur/ui-dom/week-calendar'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from '../direction-provider'
import { useFieldsetContext } from '../fieldset/context'
import { useFieldContext, useFormContext, useLabelableContext } from './field'
import { useBaseUiId } from './ids'
import { createParts, usePart, useSelect } from './primitive'
import type { RootCapability } from './primitive'

/** The instance of the WeekCalendar the parts are placed in. */
export const WeekCalendarContext = createContext<AnyInstance | null>(null)

export function useWeekCalendarInstance() {
  const instance = useContext(WeekCalendarContext)
  if (!instance) {
    throw new Error(
      'Base UI: WeekCalendarRootContext is missing. WeekCalendar parts must be placed within <WeekCalendar.Root> or <WeekPicker.Calendar>.',
    )
  }
  return instance
}

export const selectWeekCalendarModel = (state: unknown, options: unknown) =>
  weekCalendarModel(state, options)
const selectValue = (state: { value: unknown }) => state.value
const selectStatus = (state: unknown, options: unknown) => weekCalendarStatus(state, options)

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: { instance: AnyInstance; inputRef: unknown }) {
  const { validation } = useFieldContext()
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
    },
    'input',
  )
}

/** The announcement of a press. */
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

/** The Root's Field side, the parts' instance, the status inside it and the hidden input after. */
const weekCalendarCapability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const value = useSelect(instance, selectValue)
  const link = new WeekCalendarFieldLink(instance)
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
  const rest = omit(props, 'inputRef', 'renderHiddenInput')
  return {
    props: merge(rest, {
      get children() {
        return (state: unknown) =>
          createComponent(WeekCalendarContext, {
            value: instance,
            get children() {
              const children = props.children
              return [
                typeof children === 'function' && children.length
                  ? (children as (state: unknown) => JSX.Element)(state)
                  : (children as JSX.Element),
                createComponent(Status, { instance }),
              ]
            },
          })
      },
    }),
    after: () =>
      props.renderHiddenInput === false
        ? undefined
        : createComponent(HiddenInput, {
            instance,
            get inputRef() {
              return props.inputRef
            },
          }),
  }
}

let root: ((props: Record<string, unknown>) => JSX.Element) | undefined

/** The WeekCalendar's Root, with the renderer's text direction. */
export function createWeekCalendarRoot() {
  root ??= (
    createParts(
      weekCalendarPrimitive,
      { root: weekCalendarTags.root },
      weekCalendarCapability,
      () => {
        const direction = useDirection()
        return () => ({ direction: direction() })
      },
    ) as unknown as { Root: (props: Record<string, unknown>) => JSX.Element }
  ).Root
  return root
}
