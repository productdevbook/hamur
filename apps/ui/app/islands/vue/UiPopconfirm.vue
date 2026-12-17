<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@hamur/ui/vue/button'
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
} from '@hamur/ui/vue/popconfirm'

const outline = h(Button, { variant: 'outline' })
</script>

<template>
  <Popconfirm>
    <PopconfirmTrigger :render="outline">Delete project</PopconfirmTrigger>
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
</template>
