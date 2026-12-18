import { Component } from "@angular/core"
import { ProseA as DefaultProseA } from "@hamur/content/angular"

@Component({ selector: "a", template: `<ng-content />`, host: { "data-prose-a": "" } })
export default class ProseA extends DefaultProseA {}
