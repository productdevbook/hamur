<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    Popconfirm,
    PopconfirmArrow,
    PopconfirmCancel,
    PopconfirmConfirm,
    PopconfirmDescription,
    PopconfirmFooter,
    PopconfirmHeader,
    PopconfirmPopup,
    PopconfirmPortal,
    PopconfirmPositioner,
    PopconfirmTitle,
    PopconfirmTrigger,
  } from '@hamur/ui/svelte/popconfirm/index.js'
</script>

<Popconfirm>
  <PopconfirmTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Delete project
  </PopconfirmTrigger>
  <PopconfirmPortal>
    <PopconfirmPositioner>
      <PopconfirmPopup>
        <PopconfirmArrow />
        <PopconfirmHeader>
          <PopconfirmTitle>Delete this project?</PopconfirmTitle>
          <PopconfirmDescription>
            Its files and history are removed for everyone on the team.
          </PopconfirmDescription>
        </PopconfirmHeader>
        <PopconfirmFooter>
          <PopconfirmCancel>Cancel</PopconfirmCancel>
          <PopconfirmConfirm variant="destructive">Delete</PopconfirmConfirm>
        </PopconfirmFooter>
      </PopconfirmPopup>
    </PopconfirmPositioner>
  </PopconfirmPortal>
</Popconfirm>
