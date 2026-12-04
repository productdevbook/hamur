import { Component } from "@angular/core"

@Component({
  template: `<main>
    <h1>Client error</h1>
  </main>`,
})
export default class ClientError {
  constructor() {
    if (typeof window !== "undefined") throw new Error("client kaboom")
  }
}
