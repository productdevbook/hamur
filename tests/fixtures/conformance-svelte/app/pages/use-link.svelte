<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"
  import MyButtonLink from "../components/MyButtonLink.svelte"

  useHead({ title: "Use link", titleTemplate: "%s · Conformance" })
</script>

<main>
  <h1>Use link</h1>
  <MyButtonLink to="/use-link" label="Self" />
  <MyButtonLink to="/about" label="Away" />
</main>
