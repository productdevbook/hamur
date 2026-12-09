'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart } from '../primitive'
import { CalendarContext, WeekCalendarContext } from './calendarContexts'
import { useRenderElement } from '../useRenderElement'
import type { BaseUIComponentProps } from '../types'

type SectionProps = BaseUIComponentProps<any, {}> & { ref?: React.Ref<any> }

function SlotSection(props: {
  instance: AnyInstance
  slot: string
  tag: string
  part: SectionProps
}) {
  const partKey = React.useId()
  return usePart(props.instance, props.slot, { ...props.part, partKey }, props.tag)
}

function PlainSection(props: { tag: string; part: SectionProps }) {
  const { render, className, style, ref, ...elementProps } = props.part
  return useRenderElement(props.tag as 'div', props.part, { ref, props: elementProps })
}

/** GridHeader, GridBody and GridRow, WeekCalendar's too: a keyed slot of the calendar they are in, a plain element outside one. */
export function createCalendarSection(slot: string, tag: string) {
  return function CalendarSection(part: SectionProps) {
    const calendar = React.useContext(CalendarContext)
    const week = React.useContext(WeekCalendarContext)
    const instance = calendar ?? week
    return instance ? (
      <SlotSection instance={instance} slot={slot} tag={tag} part={part} />
    ) : (
      <PlainSection tag={tag} part={part} />
    )
  }
}
