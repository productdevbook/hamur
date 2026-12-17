import { Link, useRoute } from "@hamur/adapter-solid"

export default function Handbook() {
  const route = useRoute()
  return (
    <main>
      <h1>Handbook</h1>
      <p>{`Language: ${String(route().params.lang ?? "none")}`}</p>
      <Link to={{ name: "lang-handbook" }}>Handbook plain</Link>
      <Link to={{ name: "lang-handbook", params: { lang: "tr" } }}>Handbook tr</Link>
    </main>
  )
}
