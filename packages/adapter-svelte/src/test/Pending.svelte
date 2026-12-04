<script lang="ts">
  import { useNavigation } from "../index.ts"

  const navigation = useNavigation()
</script>

<p>{navigation.state} {navigation.pending}</p>
