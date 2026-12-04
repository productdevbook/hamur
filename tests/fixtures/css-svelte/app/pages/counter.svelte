<script lang="ts">
  let count = $state(0)
</script>

<main>
  <h1>Counter</h1>
  <button type="button" onclick={() => count++}>Count {count}</button>
  <p class="mark">Mark</p>
  <p class="glob">Global</p>
</main>

<style lang="scss">
  $c: red;
  .mark {
    color: $c;
  }
  :global(.glob) {
    color: red;
  }
</style>
