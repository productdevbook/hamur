import { Component } from "@angular/core"
import { createError } from "hamur/app"

@Component({ template: `<h1>Fatal</h1>` })
export default class Fatal {
  constructor() {
    throw createError({ status: 500, message: "fatal boom", fatal: true })
  }
}
