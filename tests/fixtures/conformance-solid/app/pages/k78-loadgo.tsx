import { Link, useData } from "@hamur/adapter-solid"

export default function K78Loadgo() {
  const data = useData()
  return (
    <main>
      <h1>K78 load redirect page</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
    </main>
  )
}
