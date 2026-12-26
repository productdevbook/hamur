<script lang="ts">
  import {
    TableOfContents,
    TableOfContentsList,
    TableOfContentsItem,
    TableOfContentsLink,
  } from '@hamur/ui/svelte/table-of-contents/index.js'
</script>

<TableOfContents class="w-xs max-w-full" aria-label="On this page" defaultValue="installation">
  <TableOfContentsList>
    <TableOfContentsItem>
      <TableOfContentsLink href="#installation">Installation</TableOfContentsLink>
      <TableOfContentsList>
        <TableOfContentsItem>
          <TableOfContentsLink href="#usage">Usage</TableOfContentsLink>
        </TableOfContentsItem>
      </TableOfContentsList>
    </TableOfContentsItem>
    <TableOfContentsItem>
      <TableOfContentsLink href="#files">Source files</TableOfContentsLink>
    </TableOfContentsItem>
  </TableOfContentsList>
</TableOfContents>
