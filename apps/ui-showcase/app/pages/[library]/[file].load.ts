import type { Entries } from 'hamur/app'
import { LIBRARIES, examplesOf } from '../../examples.ts'

export const entries = (() =>
  LIBRARIES.flatMap((library) => Object.keys(examplesOf(library)).map((file) => ({ library, file })))) satisfies Entries
export const dynamicParams = false
