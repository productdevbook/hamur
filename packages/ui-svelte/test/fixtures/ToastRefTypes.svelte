<script lang="ts">
  // Type test (svelte-check): a part's `ref` binds to a variable of the element it renders,
  // without a cast.
  import { Toast } from '../../src/toast'

  let root = $state<HTMLDivElement | null>(null)
  let title = $state<HTMLHeadingElement | null>(null)
  let close = $state<HTMLButtonElement | null>(null)
  let viewport = $state<HTMLDivElement | null>(null)
  let portal = $state<HTMLDivElement | null>(null)
  const toast = { id: 'a' }
</script>

<Toast.Provider>
  <Toast.Portal bind:ref={portal}>
    <Toast.Viewport bind:ref={viewport}>
      <Toast.Root {toast} bind:ref={root}>
        <Toast.Title bind:ref={title} />
        <Toast.Close bind:ref={close} />
      </Toast.Root>
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
