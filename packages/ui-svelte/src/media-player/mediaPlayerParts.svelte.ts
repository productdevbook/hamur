import { untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import type { MediaPlayerApi } from '@hamur/ui-dom/media-player-primitive'
import { useDirection } from '../internals/direction.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

/** The Root's instance, or the error of a part rendered outside its Root. */
export function requireMediaPlayer(part: string) {
  const instance = useInstance('media-player')
  if (!instance) {
    throw new Error(
      `Base UI: MediaPlayer.${part} is rendered outside MediaPlayer.Root. ` +
        'Its state and actions come from the Root, so it cannot render. ' +
        `Place MediaPlayer.${part} inside MediaPlayer.Root.`,
    )
  }
  return instance
}

/** The direction of the Root's subtree. */
export function useMediaPlayerRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ rtl: direction.value === 'rtl' })
}

/** After every commit of the Root and every change of the snapshot, the element and the settings agree. */
export function useMediaPlayerRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const snapshot = useSelect(instance, (state) => state.snapshot)
  $effect(() => {
    void options()
    void snapshot.value
    untrack(() => (instance.api as unknown as MediaPlayerApi).sync())
  })
  return restProps
}

const plain = (part: string) => (slotProps: () => Props, rest: () => Props) => {
  requireMediaPlayer(part)
  return { slot: slotProps, rest }
}

export const useMediaPlayerMedia = plain('Media')
export const useMediaPlayerControls = plain('Controls')
export const useMediaPlayerTime = plain('Time')
export const useMediaPlayerError = plain('Error')

/** A SeekBuffered reads the orientation of the Seek it is placed within. */
export function useMediaPlayerSeekBuffered(slotProps: () => Props, rest: () => Props): Hooked {
  requireMediaPlayer('SeekBuffered')
  const seek = useInstance('slider')
  const orientation = seek ? useSelect(seek, (_, options) => options.orientation) : undefined
  return { slot: () => ({ ...slotProps(), orientation: orientation?.value }), rest }
}

/**
 * A button's visible text, read from its element, names it: the author's `aria-label` and
 * `aria-labelledby` go to the slot, and the browser reads the text once mounted.
 */
const button =
  (part: string) =>
  (slotProps: () => Props, rest: () => Props): Hooked => {
    requireMediaPlayer(part)
    const key = createAttachmentKey()
    let text = $state.raw('')
    const read = (node: HTMLElement) => {
      text = getClipboardTriggerText(node)
    }
    const watch = (node: HTMLElement) => {
      read(node)
      const observer = new MutationObserver(() => read(node))
      observer.observe(node, { childList: true, subtree: true, characterData: true })
      return () => observer.disconnect()
    }
    return {
      slot: () => ({
        ...slotProps(),
        'aria-label': rest()['aria-label'],
        'aria-labelledby': rest()['aria-labelledby'],
        text,
      }),
      rest: () => {
        const { 'aria-label': _, 'aria-labelledby': __, ...others } = rest()
        return { ...others, [key]: watch }
      },
    }
  }

export const useMediaPlayerPlayButton = button('PlayButton')
export const useMediaPlayerSeekButton = button('SeekButton')
export const useMediaPlayerMuteButton = button('MuteButton')
export const useMediaPlayerCaptionsButton = button('CaptionsButton')
export const useMediaPlayerPictureInPictureButton = button('PictureInPictureButton')
export const useMediaPlayerFullscreenButton = button('FullscreenButton')
