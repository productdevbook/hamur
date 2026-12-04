import { Component, input } from "@angular/core"

@Component({
  template: `<div style="font-family: system-ui, sans-serif; padding: 24px">
    <h1 style="font-size: 20px">Welcome, {{ name() }}</h1>
    <p><a href="/dashboard">Open your dashboard</a></p>
  </div>`,
})
export default class Welcome {
  readonly name = input.required<string>()
}
