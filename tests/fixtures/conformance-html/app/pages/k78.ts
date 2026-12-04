import { Form, Link } from "@hamur/adapter-html"
import { k78SignIn, k78SignOut } from "#server"

export default function K78(): string {
  return `<main><h1>K78</h1><p>${Link({ to: "/k78-list/page", children: "List page" })}</p><p>${Link({ to: "/k78-listgo/page", children: "List redirect page" })}</p><p>${Link({ to: "/k78-route", children: "Route page" })}</p><p>${Link({ to: "/k78-route401", children: "Route 401 page" })}</p><p>${Link({ to: "/k78-load", children: "Load page" })}</p><p>${Link({ to: "/k78-loadgo", children: "Load redirect page" })}</p><p>${Link({ to: "/k78-chain/a", children: "Chain a" })}</p>${Form({ action: k78SignIn }, "<button>Sign in</button>")}${Form({ action: k78SignOut }, "<button>Sign out</button>")}</main>`
}
