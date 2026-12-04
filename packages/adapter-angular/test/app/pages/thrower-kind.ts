import { Component } from "@angular/core"
import { createError, notFound, redirect } from "hamur/app"

export const thrown = { kind: "secret" as "secret" | "redirect" | "not-found" | "fatal" }

@Component({ selector: "test-thrower-kind", template: `<p>Thrower kind</p>` })
export default class ThrowerKind {
  constructor() {
    if (thrown.kind === "redirect") throw redirect("/to")
    if (thrown.kind === "not-found") notFound()
    if (thrown.kind === "fatal") throw createError({ status: 500, message: "fatal in boundary", fatal: true })
    throw Object.assign(new Error("db password leaked"), { data: { secret: "s3cret" } })
  }
}
