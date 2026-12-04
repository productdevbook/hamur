import { Link, useData, useHead } from "@hamur/adapter-react"

export default function Page() {
  const { title } = useData<{ title: string }>()
  useHead({ title })
  return (
    <main>
      <h1>{title}</h1>
      <Link to="/about">About</Link>
    </main>
  )
}
