import { Outlet, useData, read } from "@hamur/adapter-html"
import k78auth from "../middleware/k78auth.ts"
import { loadK62App } from "#server"

export const reads = { k62App: read(loadK62App) }

export const meta = { middleware: k78auth }

export default function K62Group(): string {
  return `<section><p>K62 group layout</p><p>K62 group data: ${JSON.stringify(useData(reads).k62App)}</p>${Outlet()}</section>`
}
