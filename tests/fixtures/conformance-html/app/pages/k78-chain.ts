import { Form, Link, Outlet, useData } from "@hamur/adapter-html"
import { k78SignOut } from "#server"

export default function K78Chain(): string {
  return `<main><h1>K78 chain</h1><p>Data: ${JSON.stringify(useData())}</p><p>${Link({ to: "/k78-chain/a", children: "Chain a" })}</p><p>${Link({ to: "/k78-chain/b", children: "Chain b" })}</p><p>${Link({ to: "/k78", children: "K78 hub" })}</p>${Form({ action: k78SignOut }, "<button>Sign out</button>")}${Outlet()}</main>`
}
