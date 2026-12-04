<script lang="ts">
  import { navigateTo } from "@hamur/adapter-svelte";

  let { data } = $props();

  function back() {
    void navigateTo("/");
  }
</script>

<h1>{data.title}</h1>
<p>Post {data.slug}, read by load</p>
<button onclick={back}>Back</button>
