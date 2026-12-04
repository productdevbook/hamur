import { useSeoMeta } from "@hamur/adapter-html"

export default function About(): string {
  useSeoMeta({ title: "About", description: "About the site." })
  return '<header><nav><a href="/">Home nav</a></nav></header><main><h1>About</h1><p>We make <strong>things</strong>. <img src="/logo.png" alt="Logo"></p></main><footer>Footer text</footer>'
}
