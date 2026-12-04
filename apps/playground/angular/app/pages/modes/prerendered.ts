import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { prerender: true } } satisfies PageMeta

@Component({ template: `<h1>Prerendered</h1>` })
export default class Prerendered {}
