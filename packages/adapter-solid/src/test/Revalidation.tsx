import { useNavigation, useRouter } from "../index.ts"

export const probe: { router?: ReturnType<typeof useRouter> } = {}

export default function Revalidation() {
  const router = useRouter()
  const navigation = useNavigation()
  probe.router = router
  return <p>{`${router.revalidation} ${navigation().revalidation ?? "idle"}`}</p>
}
