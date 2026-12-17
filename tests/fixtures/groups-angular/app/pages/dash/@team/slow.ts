import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: `<p>Team Slow {{ data()?.note }}</p>` })
export default class TeamSlow {
  readonly data = injectData<{ note: string }>()
}
