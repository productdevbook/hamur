import { useFetch, useRoute } from "@hamur/adapter-react"

export default function Author() {
  const route = useRoute()
  const { data } = useFetch<{ name: string }>(() => `/api/authors/${route.params.id}`, {
    getCachedData: (key, app) => app.asyncData.get<{ name: string }>(key)?.data,
  })
  return <p>{data?.name}</p>
}
