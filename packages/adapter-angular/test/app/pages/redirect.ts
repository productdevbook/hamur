import { Component } from "@angular/core"
import { redirect } from "hamur/app"

@Component({ template: `<h1>Redirect</h1>` })
export default class Redirect {
  constructor() {
    throw redirect("/to")
  }
}
