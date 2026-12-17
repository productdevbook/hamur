<script lang="ts">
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
  } from '../../../svelte/popconfirm'

  let {
    open,
    onConfirm,
    triggerLabel,
    title,
    description,
  }: {
    open?: boolean
    onConfirm?: () => void
    triggerLabel: string
    title: string
    description: string
  } = $props()
</script>

<Popconfirm defaultOpen={open} {onConfirm}>
  <PopconfirmTrigger>{triggerLabel}</PopconfirmTrigger>
  <PopconfirmPortal>
    <PopconfirmPositioner>
      <PopconfirmPopup>
        <PopconfirmArrow />
        <PopconfirmHeader>
          <PopconfirmTitle>{title}</PopconfirmTitle>
          <PopconfirmDescription>{description}</PopconfirmDescription>
        </PopconfirmHeader>
        <PopconfirmFooter>
          <PopconfirmCancel>Cancel</PopconfirmCancel>
          <PopconfirmConfirm variant="destructive">Delete</PopconfirmConfirm>
        </PopconfirmFooter>
      </PopconfirmPopup>
    </PopconfirmPositioner>
  </PopconfirmPortal>
</Popconfirm>
