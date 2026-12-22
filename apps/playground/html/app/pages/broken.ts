import { createError, read } from "hamur/app"

const fail = (): never => {
  throw createError({ status: 500, message: "The loader failed" })
}

export const reads = { broken: read(fail) }

export default function Broken(): string {
  return "<h1>Broken page</h1>"
}
