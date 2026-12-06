import { defineTask } from "hamur/server"
import * as v from "valibot"

export default defineTask({
  description: "Delete cached reports older than a number of days",
  input: v.optional(v.object({ days: v.optional(v.pipe(v.number(), v.minValue(1)), 30) }), {}),
  run: ({ days }) => ({ days }),
})
