import { useData } from "@hamur/adapter-html"

export default function About(): string {
  return `<h1>About ${useData<{ locale: string }>().locale}</h1>`
}
