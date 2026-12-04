import { useFetch } from "../index.ts"

type Post = { id: number; secret: string }

export default function Fetched(props: { out: { clear?: () => void } }) {
  const result = useFetch<Post, Post, "id">("/api/x", { key: "k", pick: ["id"] })
  props.out.clear = result.clear
  // @ts-expect-error secret is not picked
  void result.data()?.secret
  return <p>{result.data()?.id ?? "loading"}</p>
}
