import { Component } from "@angular/core"

@Component({ template: `<p id="angular-broken">Angular broken</p>` })
export default class Broken {
  constructor() {
    if (typeof window !== "undefined") throw new Error("Broken angular island")
  }
}
