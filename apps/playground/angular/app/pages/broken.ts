import { Component } from "@angular/core"
import { createError, read } from "hamur/app"

const fail = (): never => {
  throw createError({ status: 500, message: "The loader failed" })
}

export const reads = { broken: read(fail) }

@Component({ template: `<h1>Broken page</h1>` })
export default class Broken {}
