<script lang="ts">
  import { useId } from "@hamur/adapter-svelte"

  const id = useId()
  const other = useId()
</script>

<main>
  <h1>Ids</h1>
  <label for={id}>Name</label>
  <input {id} />
  <label for={other}>Email</label>
  <input id={other} />
</main>
