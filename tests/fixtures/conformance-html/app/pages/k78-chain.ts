import { Form, Link, Outlet, useData, read } from "@hamur/adapter-html"
import { k78SignOut, loadK78Chain } from "#server"

export const reads = { k78Chain: read(loadK78Chain) }

export default function K78Chain(): string {
  return `<main><h1>K78 chain</h1><p>Data: ${JSON.stringify(useData(reads).k78Chain)}</p><p>${Link({ to: "/k78-chain/a", children: "Chain a" })}</p><p>${Link({ to: "/k78-chain/b", children: "Chain b" })}</p><p>${Link({ to: "/k78", children: "K78 hub" })}</p>${Form({ action: k78SignOut }, "<button>Sign out</button>")}${Outlet()}</main>`
}
