import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { serverOnly: true } satisfies PageMeta

@Component({ template: `<h1>Server-only</h1>` })
export default class ServerOnly {}
