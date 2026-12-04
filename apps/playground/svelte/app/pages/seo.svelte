<script lang="ts">
  import { useSeoMeta } from "@hamur/adapter-svelte"
  import { useBreadcrumbItems, useSchemaOrg } from "@hamur/seo/svelte"
  import { defineArticle, definePerson } from "@hamur/seo/schema"

  useSeoMeta({ title: "SEO", description: "Search tags, a schema.org graph and breadcrumbs.", ogTitle: "SEO in Hamur" })
  useSchemaOrg(
    defineArticle({
      headline: "SEO in Hamur",
      author: definePerson({ name: "Ada" }),
      datePublished: new Date("2026-11-01"),
    }),
  )
  const crumbs = useBreadcrumbItems()
</script>

<main>
  <h1>SEO</h1>
  <p>View the page source for the description, the canonical link and the JSON-LD graph.</p>
  <ol>
    {#each crumbs as item (item.label)}
      <li>{item.label}</li>
    {/each}
  </ol>
  <p><a href="/robots.txt">robots.txt</a> <a href="/sitemap.xml">sitemap.xml</a></p>
</main>
