import Highlight from "../components/Highlight.server.ts"

export default function Home(): string {
  return `<main><h1>Home</h1>${Highlight({ code: "const a = 1", lang: "ts" })}</main>`
}
