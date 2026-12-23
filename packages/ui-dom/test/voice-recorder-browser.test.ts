import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const once = (target: EventTarget, type: string) =>
  new Promise<Event>((resolve) => target.addEventListener(type, resolve, { once: true }))

describe.skipIf(typeof document === 'undefined')('VoiceRecorder in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let recorder: typeof import('../src/voice-recorder')
  let player: typeof import('../src/media-player-primitive')
  let mount: typeof import('./primitive/mount').mount
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    recorder = await import('../src/voice-recorder')
    player = await import('../src/media-player-primitive')
    mount = (await import('./primitive/mount')).mount
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  /** A microphone that hears a tone; what it gave. */
  const fakeMicrophone = () => {
    const context = new AudioContext()
    cleanups.push(() => void context.close())
    const streams: MediaStream[] = []
    vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(async () => {
      await context.resume()
      const oscillator = context.createOscillator()
      const out = context.createMediaStreamDestination()
      oscillator.connect(out)
      oscillator.start()
      streams.push(out.stream)
      return out.stream
    })
    return streams
  }

  const render = (options: Record<string, unknown> = {}) => {
    const form = document.body.appendChild(document.createElement('form'))
    form.addEventListener('submit', (event) => event.preventDefault())
    const instance = k.kernel.createInstance(recorder.voiceRecorderPrimitive as never, {
      host: k.testHost.host(),
      options: { name: 'message', ...options },
    }) as any
    const part = (slot: string, tag: string, at: Element) => {
      const mounted = mount(instance, slot, { tag, container: () => at })
      cleanups.push(mounted.unmount)
      return mounted.element
    }
    const root = part('root', 'div', form)
    const trigger = part('trigger', 'button', root) as HTMLButtonElement
    trigger.textContent = 'Record'
    const pause = part('pause', 'button', root) as HTMLButtonElement
    pause.textContent = 'Pause'
    const audio = part('audio', 'audio', root) as HTMLAudioElement
    part('status', 'div', root)
    part('input', 'input', root)
    instance.hydrated()
    return { form, instance, root, trigger, pause, audio }
  }
  const reach = (root: Element, status: string) =>
    vi.waitFor(() => expect(root.getAttribute('data-status')).toBe(status), { timeout: 5000 })

  it('records a file that the form sends and the Audio plays and seeks', async () => {
    const streams = fakeMicrophone()
    const { form, instance, root, trigger, pause, audio } = render({ required: true })
    expect(form.checkValidity()).toBe(false)
    await browser.userEvent.click(trigger)
    await reach(root, 'recording')
    await wait(700)
    expect(form.checkValidity()).toBe(false)
    expect(Number(root.style.getPropertyValue('--voice-recorder-level'))).toBeGreaterThan(0.5)
    await browser.userEvent.click(pause)
    await wait(700)
    await browser.userEvent.click(pause)
    await wait(700)
    await browser.userEvent.click(trigger)
    await reach(root, 'recorded')

    const { file, duration, peaks } = instance.state.value
    expect(file.size).toBeGreaterThan(0)
    expect(duration).toBeGreaterThan(1.3)
    expect(peaks).toHaveLength(48)
    expect(Math.max(...peaks)).toBeGreaterThan(0.5)
    expect(streams[0]!.getTracks().map((track) => track.readyState)).toEqual(['ended'])
    expect(form.checkValidity()).toBe(true)
    const sent = new FormData(form).get('message') as File
    expect(sent.name).toBe(file.name)
    expect(sent.size).toBe(file.size)

    if (audio.readyState < 1) await once(audio, 'loadedmetadata')
    const seeked = once(audio, 'seeked')
    audio.currentTime = 1
    await seeked
    expect(audio.currentTime).toBeCloseTo(1, 1)
    if (Number.isFinite(audio.duration))
      expect(Math.abs(audio.duration - duration)).toBeLessThan(0.5)
  })

  it('is submitted from onValueChange, with its file', async () => {
    fakeMicrophone()
    const sent: unknown[] = []
    const rendered = render({ onValueChange: () => rendered.form.requestSubmit() })
    rendered.form.addEventListener('submit', () =>
      sent.push((new FormData(rendered.form).get('message') as File).size),
    )
    await browser.userEvent.click(rendered.trigger)
    await reach(rendered.root, 'recording')
    await wait(800)
    await browser.userEvent.click(rendered.trigger)
    await reach(rendered.root, 'recorded')
    expect(sent).toEqual([rendered.instance.state.value.file.size])
    expect(sent[0]).toBeGreaterThan(0)
  })

  it('has the duration given to the MediaPlayer for a file that reports none', async () => {
    const [stream] = await (async () => {
      const streams = fakeMicrophone()
      await browser.userEvent.click(document.body)
      await navigator.mediaDevices.getUserMedia({ audio: true })
      return streams
    })()
    const native = new MediaRecorder(stream!)
    const chunks: Blob[] = []
    native.addEventListener('dataavailable', (event) => chunks.push(event.data))
    // Written in slices, so the browser does not go back to put the duration in.
    native.start(200)
    await wait(1500)
    const stopped = once(native, 'stop')
    native.stop()
    await stopped
    const url = URL.createObjectURL(new Blob(chunks, { type: native.mimeType }))
    cleanups.push(() => URL.revokeObjectURL(url))
    const instance = k.kernel.createInstance(player.mediaPlayerPrimitive as never, {
      host: k.testHost.host(),
      options: { duration: 1.5 },
    }) as any
    const root = mount(instance, 'root', { tag: 'div' })
    cleanups.push(root.unmount)
    const media = mount(instance, 'media', { tag: 'audio', container: () => root.element })
    cleanups.push(media.unmount)
    const audio = media.element as HTMLAudioElement
    audio.src = url
    instance.hydrated()
    await once(audio, 'loadedmetadata')
    const snapshot = () => player.getMediaPlayerSnapshot(instance.state, instance.options)
    if (!Number.isFinite(audio.duration)) expect(snapshot().duration).toBe(1.5)
    expect(snapshot().duration).toBeGreaterThan(1)
    const seeked = once(audio, 'seeked')
    instance.api.controller.actions.seek(1)
    await seeked
    expect(audio.currentTime).toBeCloseTo(1, 1)
  })
})
