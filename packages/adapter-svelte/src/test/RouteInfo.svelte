<script lang="ts">
  import { useRoute } from "../index.ts"

  const { path, params, name } = useRoute()
</script>

<p>{name} {path} {params.slug}</p>
