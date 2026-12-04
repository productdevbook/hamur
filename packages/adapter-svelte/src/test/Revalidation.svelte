<script lang="ts">
  import { useNavigation, useRouter } from "../index.ts"

  const router = useRouter()
  const navigation = useNavigation()
  ;(globalThis as { __probe?: unknown }).__probe = router
</script>

<p>{router.revalidation} {navigation.revalidation ?? "idle"}</p>
