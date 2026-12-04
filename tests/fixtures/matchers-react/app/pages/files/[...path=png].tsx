import { useRoute } from "@hamur/adapter-react"

export default function ImageFile() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Image ${(params.path as string[]).join("/")}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
