<script lang="ts">
  import { useNavigation } from "@hamur/adapter-svelte"

  const navigation = useNavigation()
</script>

<p>{`Loading ${navigation.to ?? ""}`}</p>
