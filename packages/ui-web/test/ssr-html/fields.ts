import type { FieldSegment } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { dateFieldPrimitive, dateFieldTags } from '@hamur/ui-dom/date-field'
import { dateTimeFieldPrimitive, dateTimeFieldTags } from '@hamur/ui-dom/date-time-field'
import { durationFieldPrimitive, durationFieldTags } from '@hamur/ui-dom/duration-field'
import { monthFieldPrimitive, monthFieldTags } from '@hamur/ui-dom/month-field'
import { segmentFieldModel } from '@hamur/ui-dom/segment-field'
import { timeFieldPrimitive, timeFieldTags } from '@hamur/ui-dom/time-field'
import { yearFieldPrimitive, yearFieldTags } from '@hamur/ui-dom/year-field'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/date-field/index'
import '../../src/date-time-field/index'
import '../../src/duration-field/index'
import '../../src/time-field/index'
import '../../src/month-field/index'
import '../../src/year-field/index'

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * A segment field as the neutral builder renders it: the Root (`aria-label` the five's) around its
 * Input with every segment of the model and, with `clear`, a Clear; the value text after the Root.
 */
function segmentField(target: Primitive, tags: Record<string, string>, label: string): WebBuilder {
  const names = nameOf(target.name)
  const all = { ...tags, segment: 'input' }
  return {
    tags: all,
    nameOf: names,
    // The names the Root renders as well are not only the author's.
    authored: optionNames(target).filter((name) => !/^(?:aria-|direction$)/.test(name)),
    properties: ({ field: _, clear: __, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ field: _, clear, ...rest }) {
      const props = { 'aria-label': label, locale: 'en-US', ...rest }
      const instance: AnyInstance = serverInstance(target, props)
      const view = instance.view(undefined)
      const model = segmentFieldModel(view.state, view.options)
      const segment = (each: FieldSegment) =>
        each.editable
          ? element(names('segment'), 'input', attributesOf(instance, 'segment', { segment: each }))
          : `<${names('segment')}><span ${attributesOf(instance, 'segment', { segment: each })}>${escape(each.text)}</span></${names('segment')}>`
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          element(
            names('input'),
            tags.input,
            attributesOf(instance, 'input'),
            model.segments.map(segment).join(''),
          ) + (clear ? element(names('clear'), 'button', attributesOf(instance, 'clear')) : ''),
          authoredOf(target, props).attributes,
        ) +
        element(
          names('valueText'),
          tags.valueText,
          attributesOf(instance, 'valueText'),
          escape(model.valueText),
        )
      instance.destroy()
      return html
    },
  }
}

export const fieldsBuilders = (): Record<string, WebBuilder> => ({
  'date-field': segmentField(dateFieldPrimitive as unknown as Primitive, dateFieldTags, 'Birthday'),
  'time-field': segmentField(timeFieldPrimitive as unknown as Primitive, timeFieldTags, 'Start'),
  'duration-field': segmentField(
    durationFieldPrimitive as unknown as Primitive,
    durationFieldTags,
    'Length',
  ),
  'date-time-field': segmentField(
    dateTimeFieldPrimitive as unknown as Primitive,
    dateTimeFieldTags,
    'Meeting',
  ),
  'month-field': segmentField(
    monthFieldPrimitive as unknown as Primitive,
    monthFieldTags,
    'Expiry',
  ),
  'year-field': segmentField(
    yearFieldPrimitive as unknown as Primitive,
    yearFieldTags,
    'Graduation',
  ),
})
