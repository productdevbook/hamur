import * as v from "valibot"

export const meta = {
  params: { id: v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1)) },
}

export const search = v.object({
  q: v.optional(v.string(), ""),
  page: v.optional(v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1)), "1"),
})
