'use client'
import * as React from 'react'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  CalendarFieldLink,
  calendarHiddenInputs,
  calendarModel,
  calendarStatus,
} from '@hamur/ui-dom/calendar-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { createParts, holdWrites, memo, rootId, usePart, useSelect } from '../primitive'
import type { RootCapability } from '../primitive'
import { useDirection } from '../direction-context/DirectionContext'
import { useFieldRootContext } from '../field-root-context/FieldRootContext'
import { useFormContext } from '../form-context/FormContext'
import { useLabelableContext } from '../labelable-provider/LabelableContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { getHiddenInputType } from '../getHiddenInputType'
import { NOOP } from '../noop'
import { CalendarContext } from './calendarContexts'

export { CalendarContext }

export function useCalendarInstance() {
  const instance = React.useContext(CalendarContext)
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

const linkOf = memo((instance: AnyInstance) => new CalendarFieldLink(instance))

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
  type: string | undefined
}) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  const type = useSelect(props.instance, selectInputType)
  return usePart(
    props.instance,
    'hiddenInput',
    // The input only mirrors the value; React wants a handler beside the controlled `value`.
    {
      ref,
      onChange: NOOP,
      suppressHydrationWarning: true,
      ...(type === undefined && props.type !== undefined && { type: props.type }),
    },
    'input',
  )
}

function EndInput(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'endInput', { onChange: NOOP }, 'input')
}

function Entry(props: { instance: AnyInstance; entry: string }) {
  return usePart(props.instance, 'entry', { partKey: props.entry }, 'input')
}

function Entries(props: { instance: AnyInstance }) {
  const entries = useSelect(props.instance, selectEntries)
  return entries
    ? entries
        .split('\n')
        .map((entry) => <Entry key={entry} instance={props.instance} entry={entry} />)
    : null
}

/** The range announcements. */
function Status(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectStatus)
  return usePart(props.instance, 'status', { children: text }, 'span')
}

/** The Root's Field side, the parts' instance, and the hidden inputs and status after it. */
const calendarCapability: RootCapability = (instance, options, props) => {
  const { inputRef, children, ...rest } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: (rest.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  const name = field.name ?? (options.name as string | undefined)
  const type = getHiddenInputType(
    field.setValidityData !== NOOP,
    name,
    undefined,
    Boolean(options.required),
    inputRef as React.Ref<HTMLInputElement> | undefined,
  )
  return {
    props: {
      ...rest,
      children: (
        <CalendarContext.Provider value={instance}>
          {children as React.ReactNode}
        </CalendarContext.Provider>
      ),
    },
    after: [
      <HiddenInput
        key="hidden-input"
        instance={instance}
        inputRef={inputRef as React.Ref<HTMLInputElement> | undefined}
        type={type}
      />,
      <EndInput key="end-input" instance={instance} />,
      <Entries key="entries" instance={instance} />,
      <Status key="status" instance={instance} />,
    ],
    commit: () => link.sync(input),
    deps: [rest.id, value, field, form, labelable, fieldset?.legendId],
  }
}

/** The Root of a calendar's primitive, with the renderer's text direction. */
export const createCalendarRoot = memo(function createCalendarRoot(primitive: Primitive) {
  const { Root } = createParts(primitive, { root: 'div' }, calendarCapability) as unknown as {
    Root: React.FC<Record<string, unknown>>
  }
  return function CalendarRoot(props: Record<string, unknown>) {
    return (
      <Root
        {...props}
        direction={useDirection()}
        valueWithoutHandler={props.value !== undefined && props.onValueChange === undefined}
      />
    )
  }
})
