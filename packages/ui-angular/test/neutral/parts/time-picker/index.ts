import { effect, runInInjectionContext, untracked } from '@angular/core'
import type { Injector, Signal } from '@angular/core'
import { useEffect, useMemo, useState } from 'react'
import {
  getTimePickerColumnView,
  getTimePickerColumns,
  getTimePickerListView,
} from '@hamur/ui-dom/time-picker-primitive'
import type { TimePickerListboxView } from '@hamur/ui-dom/time-picker-primitive'
import { PICKER_ROOT } from '../../../../src/date-picker/pickerParts'
import { DatePickerControl } from '../../../../src/date-picker'
import { injectModel } from '../../../../src/internals/instanceModel'
import {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
  TimePickerRoot,
} from '../../../../src/time-picker'
import { converter, currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { DATE_FIELD_PARTS } from '../date-field'
import { DATE_PICKER_PARTS, ROOT_OUTPUTS } from '../date-picker'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

/** Reads the signal once the first render is over, as the options template's effect does. */
function useLateSignal<T>(signal: Signal<T>, injector: Injector): T | undefined {
  const [value, setValue] = useState<T>()
  useEffect(() => {
    const watcher = effect(
      () => {
        const next = signal()
        untracked(() => setValue(() => next))
      },
      { injector },
    )
    return () => watcher.destroy()
  }, [signal, injector])
  return value
}

/** The picker's model through `read`, as the options template reads it. */
function usePickerModel<T>(read: (state: any, options: any) => T, deps: unknown[]) {
  const injector = currentHostInjector()
  const model = useMemo(
    () => runInInjectionContext(injector, () => injectModel(injector.get(PICKER_ROOT), read)),
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [injector, ...deps],
  )
  const late = useLateSignal(model, injector)?.value
  return (globalThis as { ngServerMode?: boolean }).ngServerMode ? model().value : late
}

const option = part(TimePickerOption, 'div')
const list = part(TimePickerList, 'div')
const column = part(TimePickerColumn, 'div')
const columns = part(TimePickerColumns, 'div')

const optionsOf = (view: TimePickerListboxView | undefined) =>
  (view?.options ?? []).map((entry) =>
    converter.build(option, { option: entry }, [entry.label], entry.key),
  )

/** The List with an Option per time, as the options template renders them. */
const List: HostDef = {
  kind: 'host',
  fn(props: Record<string, any>) {
    const { children, ...rest } = props
    const view = usePickerModel(
      (state, options) =>
        getTimePickerListView(state, options, {
          step: rest.step,
          hideUnavailable: rest.hideUnavailable,
        }),
      [rest.step, rest.hideUnavailable],
    )
    return converter.build(list, rest, [children ?? optionsOf(view)].flat(), null)
  },
}

/** A Column with an Option per value of its segment. */
const Column: HostDef = {
  kind: 'host',
  fn(props: Record<string, any>) {
    const { children, ...rest } = props
    const view = usePickerModel(
      (state, options) =>
        getTimePickerColumnView(state, options, rest.type, {
          step: rest.step,
          hideUnavailable: rest.hideUnavailable,
        }),
      [rest.type, rest.step, rest.hideUnavailable],
    )
    return converter.build(column, rest, [children ?? optionsOf(view)].flat(), null)
  },
}

/** The Columns with a Column per segment of the field. */
const Columns: HostDef = {
  kind: 'host',
  fn(props: Record<string, any>) {
    const { children, ...rest } = props
    const types = usePickerModel(
      (state, options) => getTimePickerColumns(state, options).join(' '),
      [],
    )
    const content =
      children ??
      (types ?? '')
        .split(' ')
        .filter(Boolean)
        .map((type) => converter.build(Column, { type }, [], type))
    return converter.build(columns, rest, [content].flat(), null)
  },
}

/** The parts both time pickers share after their Control and inputs. */
export const TIME_PICKER_PARTS = {
  ...DATE_PICKER_PARTS,
  List,
  Option: option,
  Columns,
  Column,
  ColumnLabel: part(TimePickerColumnLabel, 'div'),
}

export const TimePicker = {
  Root: {
    ...part(TimePickerRoot, 'div', ROOT_OUTPUTS),
    noElement: true,
    inputsFirst: true,
  } satisfies PartDef,
  Control: part(DatePickerControl, 'div'),
  ...DATE_FIELD_PARTS,
  ...TIME_PICKER_PARTS,
}
