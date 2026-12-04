import { useFetch } from "@hamur/adapter-solid"

export default function LazyData() {
  const { data } = useFetch<{ big: string }>("/api/big")
  return <p>{`lazy-data: ${data()?.big ?? "none"}`}</p>
}
