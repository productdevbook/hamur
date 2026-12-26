import type { DurationFieldRoot } from '../src/duration-field/parts'

type Absent<Key extends never> = Key

export type DurationFieldDateOptions = Absent<
  Extract<
    keyof DurationFieldRoot,
    'forceLeadingZeros' | 'placeholderValue' | 'today' | 'timeZone' | 'incompleteChange'
  >
>
