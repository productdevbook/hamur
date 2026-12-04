import { Component } from "@angular/core"
import { Outlet } from "./outlet.ts"

/** The one Angular root, inside the core's root element; it renders the tree's first entry. */
@Component({ selector: "hamur-app", imports: [Outlet], template: "<hamur-outlet />" })
export class HamurApp {}
