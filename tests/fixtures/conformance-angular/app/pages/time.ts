import { Component } from "@angular/core"
import { Time } from "@hamur/adapter-angular"

@Component({
  imports: [Time],
  template: `<main>
    <h1>Time page</h1>
    <p>
      <time hamurTime="2024-03-15T14:30:00Z" locale="en" timeZone="America/New_York" dateStyle="medium" id="abs"></time>
    </p>
    <p><time hamurTime="2020-01-01T00:00:00Z" locale="en" relative id="rel"></time></p>
  </main>`,
})
export default class TimePage {}
