<script lang="ts">
  const getN = async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    return 42
  }
</script>

<main>
  <h1>Async</h1>
  <p id="n">{await getN()}</p>
</main>
