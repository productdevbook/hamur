import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { swr: 60 } } satisfies PageMeta

@Component({ template: `<h1>Cached</h1>` })
export default class Cached {}
