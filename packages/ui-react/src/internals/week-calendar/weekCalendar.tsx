'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  WeekCalendarFieldLink,
  weekCalendarModel,
  weekCalendarPrimitive,
  weekCalendarStatus,
} from '@hamur/ui-dom/week-calendar'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { createParts, holdWrites, memo, rootId, usePart, useSelect } from '../primitive'
import type { RootCapability } from '../primitive'
import { useDirection } from '../direction-context/DirectionContext'
import { useFieldRootContext } from '../field-root-context/FieldRootContext'
import { useFormContext } from '../form-context/FormContext'
import { useLabelableContext } from '../labelable-provider/LabelableContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { NOOP } from '../noop'
import { WeekCalendarContext } from '../calendar/calendarContexts'

export { WeekCalendarContext }

export function useWeekCalendarInstance() {
  const instance = React.useContext(WeekCalendarContext)
  if (!instance) {
    throw new Error(
      'Base UI: WeekCalendarRootContext is missing. WeekCalendar parts must be placed within <WeekCalendar.Root> or <WeekPicker.Calendar>.',
    )
  }
  return instance
}

/** The month of the Grid around a part, `undefined` outside one. */
export const WeekCalendarGridContext = React.createContext<string | undefined>(undefined)
/** The first day of the Row around a part, `undefined` outside one. */
export const WeekCalendarRowContext = React.createContext<string | undefined>(undefined)
/** The date of the Cell around a Day, `undefined` outside one. */
export const WeekCalendarCellContext = React.createContext<string | undefined>(undefined)

export const selectWeekCalendarModel = (state: unknown, options: unknown) =>
  weekCalendarModel(state, options)
const selectValue = (state: { value: unknown }) => state.value
const selectStatus = (state: unknown, options: unknown) => weekCalendarStatus(state, options)

const linkOf = memo((instance: AnyInstance) => new WeekCalendarFieldLink(instance))

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
}) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  // The input only mirrors the value; React wants a handler beside the controlled `value`.
  return usePart(
    props.instance,
    'hiddenInput',
    { ref, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The announcement of a press. */
function Status(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectStatus)
  return usePart(props.instance, 'status', { children: text }, 'span')
}

/** The Root's Field side, the parts' instance, the status inside it and the hidden input after. */
const weekCalendarCapability: RootCapability = (instance, _options, props) => {
  const { inputRef, renderHiddenInput = true, children, ...rest } = props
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
  return {
    props: {
      ...rest,
      children: (
        <WeekCalendarContext.Provider value={instance}>
          {children as React.ReactNode}
          <Status instance={instance} />
        </WeekCalendarContext.Provider>
      ),
    },
    after: renderHiddenInput ? (
      <HiddenInput
        key="hidden-input"
        instance={instance}
        inputRef={inputRef as React.Ref<HTMLInputElement> | undefined}
      />
    ) : null,
    commit: () => link.sync(input),
    deps: [rest.id, value, field, form, labelable, fieldset?.legendId],
  }
}

const { Root } = createParts(
  weekCalendarPrimitive,
  { root: 'div' },
  weekCalendarCapability,
) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

/** The WeekCalendar's Root, with the renderer's text direction. */
export function WeekCalendarRootPart(props: Record<string, unknown>) {
  return <Root {...props} direction={useDirection()} />
}
