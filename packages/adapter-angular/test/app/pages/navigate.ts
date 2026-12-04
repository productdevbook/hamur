import { Component } from "@angular/core"
import { Navigate } from "../../../src/index.ts"

@Component({ imports: [Navigate], template: `<hamur-navigate to="/to" />` })
export default class NavigatePage {}
