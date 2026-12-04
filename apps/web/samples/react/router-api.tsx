import { onAfterNavigate, onBeforeNavigate, useRoute, useRouter } from "@hamur/adapter-react"
import { useEffect } from "react"

export default function Shell() {
  const router = useRouter()
  const route = useRoute()

  useEffect(() => {
    const removeGuard = router.beforeEach((to) =>
      to.path.startsWith("/admin") && route.meta.public !== true ? { name: "login" } : undefined,
    )
    const removeAfter = router.afterEach((to, from, failure) => {
      if (!failure) console.log(`${from.path} to ${to.path}`)
    })
    const removeError = router.onError((error, to) => console.error(`navigation to ${to?.path} failed`, error))
    return () => {
      removeGuard()
      removeAfter()
      removeError()
    }
  }, [router, route.meta.public])

  onBeforeNavigate((navigation) => {
    if (navigation.type === "leave" && document.hidden) navigation.cancel()
  })
  onAfterNavigate((navigation) => console.log(navigation.type, navigation.to?.path))

  const target = router.resolve({ name: "blog-slug", params: { slug: "hello" } })
  return (
    <a
      href={target.href}
      onClick={(event) => (event.preventDefault(), void router.push(target.path, { refreshAll: true }))}
    >
      {target.path}
    </a>
  )
}
