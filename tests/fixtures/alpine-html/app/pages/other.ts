import { Link } from "@hamur/adapter-html"

export default function Other(): string {
  return (
    '<main><h1>Alpine other</h1><div><button type="button" x-data="{ n: 0 }" x-on:click="n++" x-text="\'Other count \' + n">Other count 0</button></div>' +
    Link({ to: "/", children: "Home" }) +
    "</main>"
  )
}
