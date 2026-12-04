import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { scripts: false } satisfies PageMeta

@Component({ template: `<h1>Script-free</h1>` })
export default class ScriptFree {}
