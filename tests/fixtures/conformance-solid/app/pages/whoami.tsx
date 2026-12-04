import { useFetch } from "@hamur/adapter-solid"

export default function Whoami() {
  const { data } = useFetch<{ cookie: string | null }>("/api/whoami")
  return (
    <main>
      <h1>{`Cookie: ${data()?.cookie ?? "none"}`}</h1>
    </main>
  )
}
