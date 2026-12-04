import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: `<p>Team A {{ data()?.note }}</p>` })
export default class TeamA {
  readonly data = injectData<{ note: string }>()
}
