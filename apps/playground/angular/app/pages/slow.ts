import { Component } from "@angular/core"
import { read } from "hamur/app"

const wait = () => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500))

export const reads = { ready: read(wait) }

@Component({ template: `<h1>Slow page</h1>` })
export default class Slow {}
