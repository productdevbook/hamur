import { useRoute } from "@hamur/adapter-react"

export default function OtherFile() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`File ${(params.rest as string[]).join("/")}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
