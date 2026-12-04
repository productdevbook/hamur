import type { DomProps } from "../../adapter/render.ts"

const note: string = "__NOTE__"

export default function Home({ useHead }: DomProps): string {
  useHead({ title: "Home" })
  return `<main><h1>Home</h1><p>${note}</p></main>`
}
