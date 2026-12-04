import { Component } from "@angular/core"

@Component({ template: `<h1>Boom</h1>` })
export default class Boom {
  constructor() {
    throw Object.assign(new Error("k35-secret"), { data: { secret: "k35-data" } })
  }
}
