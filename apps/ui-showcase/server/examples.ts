import { defineHandler } from 'hamur/server'
import { LIBRARIES, examplesOf } from '../app/examples.ts'

export const listExampleParams = defineHandler({
  method: 'GET',
  handler: () =>
    LIBRARIES.flatMap((library) => Object.keys(examplesOf(library)).map((file) => ({ library, file }))),
})
