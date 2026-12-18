import { Component } from "@angular/core"
import { ProseA as Base } from "@hamur/content/angular"

@Component({ selector: "a", template: `<ng-content />`, host: { "data-prose-a": "" } })
export default class ProseA extends Base {}
