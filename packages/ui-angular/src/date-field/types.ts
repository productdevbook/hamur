import type {
  ChangeEventDetails,
  FieldChangeReason,
  FieldParts,
  FieldSegment,
} from '@hamur/ui-core'

export type DateFieldRootChangeEventReason = FieldChangeReason

export type DateFieldRootChangeEventDetails = ChangeEventDetails<DateFieldRootChangeEventReason>

/** The segments' numbers: what the user has typed so far. `hour` is the number the segment shows. */
export type DateFieldParts = FieldParts

export interface DateFieldValueChangeEvent<Value = string> {
  value: Value | null
  details: DateFieldRootChangeEventDetails
}

/** `incompleteChange`: the numbers of every segment (`null` for an empty one) as `value`. */
export interface DateFieldIncompleteChangeEvent {
  value: DateFieldParts
  details: DateFieldRootChangeEventDetails
}

/** The context of `<ng-template hamurDateFieldInputContent let-segments>`. */
export interface DateFieldInputContentContext {
  $implicit: FieldSegment[]
  segments: FieldSegment[]
}
