import { Component } from "@angular/core"
import { injectError } from "@hamur/adapter-angular"

@Component({ template: `<p>Team failed {{ error()?.status }}</p>` })
export default class TeamBrokenError {
  readonly error = injectError()
}
