import { buildTime } from "../../macros/build-time.ts" with { type: "macro" }

export default function Home(): string {
  return `<main><h1>Macros</h1><p id="built">${buildTime()}</p></main>`
}
