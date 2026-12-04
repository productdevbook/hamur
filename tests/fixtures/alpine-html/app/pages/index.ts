import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return (
    '<main><h1>Alpine home</h1><p x-data x-text="$greeting">Greeting pending</p><div><button type="button" x-data="{ n: 0 }" x-on:click="n++" x-text="\'Home count \' + n">Home count 0</button></div>' +
    Link({ to: "/other", children: "Other" }) +
    Link({ to: "/plain", children: "Plain" }) +
    "</main>"
  )
}
