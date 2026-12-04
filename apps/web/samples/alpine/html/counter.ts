import { Link } from "@hamur/adapter-html"

export default function Counter(): string {
  return (
    '<button type="button" x-data="{ n: 0 }" x-on:click="n++" x-text="\'Count \' + n">Count 0</button>' +
    Link({ to: "/other", children: "Other" })
  )
}
