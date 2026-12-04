import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { ssr: false } satisfies PageMeta

@Component({ template: `<h1>Single-page app</h1>` })
export default class Spa {}
