<script lang="ts">
  const title = "Svelte styles"
</script>

<main>
  <h1 class="title">{title}</h1>
  <p class="note">Note</p>
</main>

<style lang="scss">
  @use "../styles/partial";

  main {
    .note {
      color: teal;
    }
  }
</style>
