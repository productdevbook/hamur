import { useRoute, useRouter } from "@hamur/adapter-react"

export default function Table() {
  const router = useRouter()
  const route = useRoute()
  const page = Number(route.query.page ?? 1)
  return (
    <button type="button" onClick={() => router.navigate(`?page=${page + 1}`, { shallow: true })}>
      Page {page + 1}
    </button>
  )
}
