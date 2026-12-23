<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Sticky } from '@hamur/ui-svelte/sticky'
  import { TableOfContents } from '@hamur/ui-svelte/table-of-contents'
  import { play } from './_play'

  const SECTIONS = [
    {
      id: 'toc-flour',
      title: 'Flour',
      text: [
        'Flour sets how much water the dough can hold and how open the crumb gets.',
        'Start with a strong white flour and add whole grain a little at a time.',
        'Weigh it: a cup of flour changes with the way it was filled.',
      ],
      children: [
        {
          id: 'toc-protein',
          title: 'Protein',
          text: [
            'Flour with more protein builds a tighter net of gluten and takes more water.',
            'Soft wheat makes a tender loaf that spreads in the oven.',
            'Rye has little of it, so a rye dough stays sticky by nature.',
          ],
        },
        {
          id: 'toc-storing',
          title: 'Storing flour',
          text: [
            'Keep flour dry, closed and out of the sun.',
            'Whole grain flour turns sooner, because the germ holds oil.',
            'A cold cupboard is enough for a month of baking.',
          ],
        },
      ],
    },
    {
      id: 'toc-water',
      title: 'Water',
      text: [
        'Water wakes the starter and lets the gluten form.',
        'A wetter dough gives a lighter crumb and is harder to shape.',
        'In a warm kitchen use it cooler, so the rise does not run ahead.',
      ],
      children: [],
    },
    {
      id: 'toc-shaping',
      title: 'Shaping',
      text: [
        'Turn the dough out on a lightly floured table and be gentle with the gas.',
        'Fold the far side to the middle, then roll it toward you.',
        'Tension on the skin keeps the loaf tall.',
      ],
      children: [],
    },
    {
      id: 'toc-baking',
      title: 'Baking',
      text: [
        'Bake in a hot, closed pot, then lift the lid to brown the crust.',
      ],
      children: [],
    },
  ]
</script>

{#snippet headerElement({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <header {...props}>{@render children?.()}</header>
{/snippet}

<div class="toc-frame" role="region" aria-label="Sourdough handbook" tabindex="0">
  <Sticky class="toc-bar" render={headerElement} {...play('Sticky')}>
    <strong>Sourdough handbook</strong>
  </Sticky>
  <div class="toc-columns">
    <Sticky class="toc-side" stack={false} {...play('Sticky')}>
      <TableOfContents.Root class="toc" defaultValue="toc-flour" {...play('Root')}>
        <TableOfContents.List class="toc-list" {...play('List')}>
          {#each SECTIONS as section (section.id)}
            <TableOfContents.Item class="toc-item" {...play('Item')}>
              <TableOfContents.Link class="toc-link" href={`#${section.id}`} {...play('Link')}>
                {section.title}
              </TableOfContents.Link>
              {#if section.children.length > 0}
                <TableOfContents.List class="toc-list" {...play('List')}>
                  {#each section.children as child (child.id)}
                    <TableOfContents.Item class="toc-item" {...play('Item')}>
                      <TableOfContents.Link class="toc-link" href={`#${child.id}`} {...play('Link')}>
                        {child.title}
                      </TableOfContents.Link>
                    </TableOfContents.Item>
                  {/each}
                </TableOfContents.List>
              {/if}
            </TableOfContents.Item>
          {/each}
        </TableOfContents.List>
      </TableOfContents.Root>
    </Sticky>
    <div class="toc-content">
      {#each SECTIONS as section (section.id)}
        <section class="toc-section">
          <h3 id={section.id}>{section.title}</h3>
          {#each section.text as text (text)}
            <p class="toc-text">{text}</p>
          {/each}
          {#each section.children as child (child.id)}
            <div>
              <h4 id={child.id}>{child.title}</h4>
              {#each child.text as text (text)}
                <p class="toc-text">{text}</p>
              {/each}
            </div>
          {/each}
        </section>
      {/each}
    </div>
  </div>
</div>
