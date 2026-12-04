import { Component } from "@angular/core"
import { notFound } from "hamur/app"

@Component({ template: `<h1>Missing</h1>` })
export default class Missing {
  constructor() {
    notFound()
  }
}
