import { useError } from "@hamur/adapter-react"

export default function ErrorPage() {
  const error = useError()
  if (error?.route === "blog-slug" && error.status === 404) return <p>No post called {error.data?.slug}</p>
  return <p>Something went wrong ({error?.status})</p>
}
