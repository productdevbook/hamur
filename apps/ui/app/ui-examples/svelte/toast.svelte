<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Toaster, toast } from '#lib/components/ui/toast/index.js'
</script>

<Button
  variant="outline"
  onclick={() =>
    toast.add({
      title: 'Event has been created',
      description: 'Sunday, December 03, 2023 at 9:00 AM',
      actionProps: { children: 'Undo', onclick: () => console.info('Undo') },
    })}
>
  Show Toast
</Button>
<Toaster />
