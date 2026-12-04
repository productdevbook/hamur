import { useData } from "@hamur/adapter-react"

export default function About() {
  const data = useData<{ locale: string }>()
  return <h1>About {data.locale}</h1>
}
