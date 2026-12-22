import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '../src/color-picker'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { fireEvent, flush, isJSDOM, render, screen } from './helpers'

// jsdom has no pointer capture.
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

const BLUE = '#6699cc'

const box = (element: Element) => {
  element.getBoundingClientRect = () =>
    ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }) as DOMRect
}

const range = (host: HTMLElement) => host.querySelector('input[type="range"]') as HTMLInputElement
const ranges = (host: HTMLElement) =>
  Array.from(host.querySelectorAll('input[type="range"]')) as HTMLInputElement[]

describe('ColorPicker idioms', () => {
  it('exposes every part through exportAs', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerRoot #r="hamurColorPickerRoot" aria-label="Color">
        <button hamurColorPickerTrigger #t="hamurColorPickerTrigger"></button>
        <div hamurColorPickerArea #a="hamurColorPickerArea">
          <div hamurColorPickerAreaThumb #at="hamurColorPickerAreaThumb"></div>
        </div>
        <div hamurColorPickerChannelSlider channel="hue" #s="hamurColorPickerChannelSlider">
          <div hamurColorPickerChannelSliderThumb #st="hamurColorPickerChannelSliderThumb"></div>
        </div>
        <div hamurColorPickerWheel #w="hamurColorPickerWheel">
          <div hamurColorPickerWheelThumb #wt="hamurColorPickerWheelThumb"></div>
        </div>
        <input hamurColorPickerInput #i="hamurColorPickerInput" />
        <input hamurColorPickerChannelInput channel="red" #ci="hamurColorPickerChannelInput" />
        <div hamurColorPickerSwatch #sw="hamurColorPickerSwatch"></div>
        <span hamurColorPickerValue #v="hamurColorPickerValue"></span>
        <button hamurColorPickerEyeDropper #e="hamurColorPickerEyeDropper"></button>
        <output data-testid="out"
          >{{
            r && t && a && at && s && st && w && wt && i && ci && sw && v && e ? 'all' : 'none'
          }}|{{ r.open() }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('all|')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        defaultValue="#6699cc"
        locale="en-US"
        data-testid="root"
      >
        <div hamurColorPickerArea class="p" title="area" data-testid="area">
          <div hamurColorPickerAreaThumb class="t" title="thumb" data-testid="thumb"></div>
        </div>
        <div
          hamurColorPickerChannelSlider
          channel="hue"
          class="p"
          title="slider"
          data-testid="slider"
        >
          <div
            hamurColorPickerChannelSliderThumb
            class="t"
            title="sthumb"
            data-testid="sthumb"
          ></div>
        </div>
        <div hamurColorPickerWheel class="p" title="wheel" data-testid="wheel">
          <div hamurColorPickerWheelThumb class="t" title="wthumb" data-testid="wthumb"></div>
        </div>
        <input hamurColorPickerInput class="i" title="input" data-testid="input" />
        <input hamurColorPickerChannelInput channel="red" class="i" title="red" data-testid="red" />
        <span hamurColorPickerValue class="v" title="value" data-testid="value"></span>
        <button hamurColorPickerEyeDropper class="e" title="eye" data-testid="eye"></button>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('role', 'group')
    expect(root.style.getPropertyValue('--color')).not.toBe('')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    for (const [id, name, title] of [
      ['area', 'p', 'area'],
      ['thumb', 't', 'thumb'],
      ['slider', 'p', 'slider'],
      ['sthumb', 't', 'sthumb'],
      ['wheel', 'p', 'wheel'],
      ['wthumb', 't', 'wthumb'],
      ['input', 'i', 'input'],
      ['red', 'i', 'red'],
      ['value', 'v', 'value'],
      ['eye', 'e', 'eye'],
    ]) {
      expect(screen.getByTestId(id!)).toHaveClass(name!)
      expect(screen.getByTestId(id!)).toHaveAttribute('title', title)
    }
    expect(screen.getByTestId('area').style.touchAction).toBe('none')
    expect(screen.getByTestId('area').style.getPropertyValue('--hue-color')).not.toBe('')
    expect(screen.getByTestId('slider').style.getPropertyValue('--channel-gradient')).not.toBe('')
    expect(screen.getByTestId('wheel').style.getPropertyValue('--wheel-gradient')).not.toBe('')
    expect(root).not.toHaveAttribute('hamurColorPickerRoot')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        defaultValue="#6699cc"
        locale="en-US"
        disabled
        [className]="root"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div hamurColorPickerArea [className]="surface" [styleFn]="surfaceStyle" data-testid="area">
          <div
            hamurColorPickerAreaThumb
            [className]="thumb"
            [styleFn]="thumbStyle"
            data-testid="thumb"
          ></div>
        </div>
        <div
          hamurColorPickerChannelSlider
          channel="hue"
          orientation="vertical"
          [className]="slider"
          data-testid="slider"
        >
          <div hamurColorPickerChannelSliderThumb [className]="thumb" data-testid="sthumb"></div>
        </div>
        <div hamurColorPickerWheel [className]="surface" data-testid="wheel">
          <div hamurColorPickerWheelThumb [className]="thumb" data-testid="wthumb"></div>
        </div>
        <input
          hamurColorPickerInput
          [className]="input"
          [styleFn]="inputStyle"
          data-testid="input"
        />
        <span
          hamurColorPickerValue
          [className]="value"
          [styleFn]="valueStyle"
          data-testid="value"
        ></span>
        <button hamurColorPickerEyeDropper [className]="eye" data-testid="eye"></button>
      </div>`,
    })
    class Host {
      root = (state: { disabled: boolean; empty: boolean }) => `r-${state.disabled}-${state.empty}`
      rootStyle = (state: { disabled: boolean }) => ({ '--seen': String(state.disabled) })
      surface = (state: { dragging: boolean; disabled: boolean }) =>
        `s-${state.dragging}-${state.disabled}`
      surfaceStyle = (state: { disabled: boolean }) => ({ '--seen': String(state.disabled) })
      thumb = (state: { dragging: boolean; focused: boolean }) =>
        `t-${state.dragging}-${state.focused}`
      thumbStyle = (state: { focused: boolean }) => ({ '--seen': String(state.focused) })
      slider = (state: { orientation: string }) => `o-${state.orientation}`
      input = (state: { invalid: boolean }) => `i-${state.invalid}`
      inputStyle = (state: { invalid: boolean }) => ({ '--seen': String(state.invalid) })
      value = (state: { empty: boolean }) => `v-${state.empty}`
      valueStyle = (state: { empty: boolean }) => ({ '--seen': String(state.empty) })
      eye = (state: { unsupported: boolean; active: boolean; disabled: boolean }) =>
        `e-${state.unsupported}-${state.active}-${state.disabled}`
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('r-true-false')
    expect(root.style.getPropertyValue('--seen')).toBe('true')
    expect(screen.getByTestId('area')).toHaveClass('s-false-true')
    expect(screen.getByTestId('area').style.getPropertyValue('--seen')).toBe('true')
    expect(screen.getByTestId('thumb')).toHaveClass('t-false-false')
    expect(screen.getByTestId('thumb').style.getPropertyValue('--seen')).toBe('false')
    expect(screen.getByTestId('slider')).toHaveClass('o-vertical')
    expect(screen.getByTestId('sthumb')).toHaveClass('t-false-false')
    expect(screen.getByTestId('wheel')).toHaveClass('s-false-true')
    expect(screen.getByTestId('wthumb')).toHaveClass('t-false-false')
    expect(screen.getByTestId('input')).toHaveClass('i-false')
    expect(screen.getByTestId('input').style.getPropertyValue('--seen')).toBe('false')
    expect(screen.getByTestId('value')).toHaveClass('v-false')
    expect(screen.getByTestId('value').style.getPropertyValue('--seen')).toBe('false')
    expect(screen.getByTestId('eye')).toHaveClass(
      `e-${typeof (window as { EyeDropper?: unknown }).EyeDropper === 'undefined'}-false-true`,
    )
  })

  it('reads the number, boolean and enum inputs as attributes', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        defaultValue="#6699cc"
        locale="en-US"
        readOnly
        required
        colorSpace="hsl"
        format="rgb"
        data-testid="root"
      >
        <div hamurColorPickerArea xStep="10" yStep="20" data-testid="area">
          <div hamurColorPickerAreaThumb data-testid="thumb"></div>
        </div>
        <div
          hamurColorPickerChannelSlider
          channel="hue"
          step="7"
          orientation="vertical"
          data-testid="slider"
        >
          <div hamurColorPickerChannelSliderThumb data-testid="sthumb"></div>
        </div>
        <div hamurColorPickerWheel step="9" data-testid="wheel">
          <div hamurColorPickerWheelThumb data-testid="wthumb"></div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('data-readonly')
    expect(root).toHaveAttribute('data-required')
    const [x, y] = ranges(screen.getByTestId('thumb'))
    expect(x).toHaveAttribute('step', '10')
    expect(y).toHaveAttribute('step', '20')
    expect(x).toHaveAttribute('aria-readonly', 'true')
    expect(range(screen.getByTestId('sthumb'))).toHaveAttribute('step', '7')
    expect(range(screen.getByTestId('sthumb'))).toHaveAttribute('aria-orientation', 'vertical')
    expect(screen.getByTestId('slider')).toHaveAttribute('data-orientation', 'vertical')
    expect(range(screen.getByTestId('wthumb'))).toHaveAttribute('step', '9')
    const hidden = root.nextElementSibling as HTMLInputElement
    expect(hidden.value).toMatch(/^rgb\(/)
  })

  it('reports each change with its reason, color and channel, then the commit', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        defaultValue="#6699cc"
        locale="en-US"
        (valueChange)="changes.push($event)"
        (valueCommitted)="commits.push($event)"
      >
        <div hamurColorPickerChannelSlider channel="hue" data-testid="slider">
          <div hamurColorPickerChannelSliderThumb data-testid="thumb"></div>
        </div>
        <div hamurColorPickerArea>
          <div hamurColorPickerAreaThumb data-testid="area-thumb"></div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      commits = commits
    }
    const { user } = await render(Host)
    const input = range(screen.getByTestId('thumb'))
    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(changes).toHaveLength(1)
    expect(changes[0].value).not.toBe(BLUE)
    expect(changes[0].details.reason).toBe('keyboard')
    expect(changes[0].details.channel).toBe('hue')
    expect(changes[0].details.color).toBeTruthy()
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect(commits).toHaveLength(1)
    expect(commits[0].value).toBe(changes[0].value)
    expect(commits[0].details.reason).toBe('keyboard')
    await user.keyboard('{Home}')
    expect(changes.at(-1).details.channel).toBe('hue')
    expect(input.value).toBe('0')
  })

  it('keeps the value the parent holds and does not report a canceled change', async () => {
    const changes: any[] = []
    const value = signal<string | null>(BLUE)
    @Component({
      imports: [ColorPicker],
      template: `<div
          hamurColorPickerRoot
          aria-label="Controlled"
          locale="en-US"
          [value]="value()"
          (valueChange)="changes.push($event)"
          data-testid="controlled"
        >
          <input hamurColorPickerInput data-testid="text" />
          <div hamurColorPickerChannelSlider channel="hue">
            <div hamurColorPickerChannelSliderThumb data-testid="thumb"></div>
          </div>
        </div>
        <div
          hamurColorPickerRoot
          aria-label="Canceled"
          locale="en-US"
          [defaultValue]="blue"
          (valueChange)="$event.details.cancel(); canceled.push($event)"
        >
          <div hamurColorPickerChannelSlider channel="hue">
            <div hamurColorPickerChannelSliderThumb data-testid="canceled-thumb"></div>
          </div>
        </div>`,
    })
    class Host {
      value = value
      changes = changes
      blue = BLUE
      canceled: any[] = []
    }
    const { user, component } = await render(Host)
    const hue = range(screen.getByTestId('thumb'))
    const before = hue.value
    await user.click(hue)
    await user.keyboard('{ArrowRight}')
    expect(changes).toHaveLength(1)
    expect(hue.value).toBe(before)
    expect((screen.getByTestId('text') as HTMLInputElement).value).toBe(BLUE)
    value.set('#ff0000')
    await flush()
    expect((screen.getByTestId('text') as HTMLInputElement).value).toBe('#ff0000')
    const canceled = range(screen.getByTestId('canceled-thumb'))
    const start = canceled.value
    await user.click(canceled)
    await user.keyboard('{ArrowRight}')
    expect(component.canceled).toHaveLength(1)
    expect(canceled.value).toBe(start)
  })

  it('opens the popup from the Trigger, names both and reports the open state', async () => {
    const opens: any[] = []
    const completes: boolean[] = []
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Background"
        locale="en-US"
        defaultValue="#6699cc"
        [actionsRef]="actionsRef"
        (openChange)="opens.push($event)"
        (openChangeComplete)="completes.push($event)"
      >
        <button hamurColorPickerTrigger data-testid="trigger"></button>
        <ng-template hamurColorPickerPortal>
          <div hamurColorPickerPositioner data-testid="positioner">
            <div hamurColorPickerPopup data-testid="popup">
              <div hamurColorPickerArea>
                <div hamurColorPickerAreaThumb data-testid="thumb"></div>
              </div>
              <input hamurColorPickerInput data-testid="input" />
              <button hamurColorPickerClose data-testid="close">Done</button>
            </div>
          </div>
        </ng-template>
      </div>`,
    })
    class Host {
      opens = opens
      completes = completes
      actionsRef = actionsRef
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAccessibleName(/^Choose color, /)
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).not.toHaveAttribute('data-empty')
    expect(screen.queryByTestId('popup')).toBeNull()
    await user.click(trigger)
    await flush()
    expect(opens).toHaveLength(1)
    expect(opens[0].open).toBe(true)
    expect(opens[0].details.reason).toBe('trigger-press')
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAccessibleName('Background')
    expect(document.activeElement).toBe(ranges(screen.getByTestId('thumb'))[0])
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByTestId('close'))
    await flush()
    expect(screen.queryByTestId('popup')).toBeNull()
    expect(opens.at(-1).open).toBe(false)
    expect(completes).toContain(false)
    await user.click(trigger)
    await flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    actionsRef.current!.close()
    await flush()
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('opens initially, and never while disabled', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerRoot aria-label="One" locale="en-US" defaultOpen>
          <button hamurColorPickerTrigger data-testid="open"></button>
          <ng-template hamurColorPickerPortal>
            <div hamurColorPickerPositioner>
              <div hamurColorPickerPopup data-testid="popup-one"></div>
            </div>
          </ng-template>
        </div>
        <div hamurColorPickerRoot aria-label="Two" locale="en-US" disabled>
          <button hamurColorPickerTrigger data-testid="off"></button>
          <ng-template hamurColorPickerPortal>
            <div hamurColorPickerPositioner>
              <div hamurColorPickerPopup data-testid="popup-two"></div>
            </div>
          </ng-template>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await flush()
    expect(screen.queryByTestId('popup-one')).not.toBeNull()
    expect(screen.getByTestId('off')).toBeDisabled()
    await user.click(screen.getByTestId('off'))
    await flush()
    expect(screen.queryByTestId('popup-two')).toBeNull()
  })

  it('names the Trigger from its color, its text or aria-label, and marks it empty', async () => {
    const text = signal('')
    @Component({
      imports: [ColorPicker],
      template: `<div
          hamurColorPickerRoot
          aria-label="Background"
          locale="en-US"
          defaultValue="#6699cc"
          [getColorName]="name"
        >
          <button hamurColorPickerTrigger data-testid="generated"></button>
        </div>
        <div hamurColorPickerRoot aria-label="Background" locale="en-US" [getColorName]="name">
          <button hamurColorPickerTrigger data-testid="text">{{ text() }}</button>
        </div>
        <div hamurColorPickerRoot aria-label="Background" locale="en-US" defaultValue="#6699cc">
          <button hamurColorPickerTrigger aria-label="Paint" data-testid="label"></button>
        </div>`,
    })
    class Host {
      text = text
      name = () => 'Ocean'
    }
    await render(Host)
    expect(screen.getByTestId('generated')).toHaveAccessibleName('Choose color, Ocean')
    expect(screen.getByTestId('generated')).not.toHaveAttribute('data-empty')
    expect(screen.getByTestId('text')).toHaveAttribute('data-empty')
    expect(screen.getByTestId('text')).toHaveAccessibleName('Choose color, No color')
    expect(screen.getByTestId('label')).toHaveAccessibleName('Paint')
    text.set('Pick')
    await flush()
    expect(screen.getByTestId('text')).toHaveAccessibleName('Pick')
  })

  it('gives the Area two inputs in its thumb and moves focus between them with the arrow keys', async () => {
    const changes: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        locale="en-US"
        defaultValue="#6699cc"
        (valueChange)="changes.push($event)"
      >
        <div hamurColorPickerArea data-testid="area">
          <div hamurColorPickerAreaThumb [getAriaValueText]="text" data-testid="thumb">
            <b data-testid="content">dot</b>
          </div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      text = (channel: string) => `custom ${channel}`
    }
    const { user } = await render(Host)
    const thumb = screen.getByTestId('thumb')
    const [x, y] = ranges(thumb)
    expect(thumb.children).toHaveLength(3)
    expect(thumb.firstElementChild).toBe(screen.getByTestId('content'))
    expect(x).toHaveAttribute('aria-orientation', 'horizontal')
    expect(y).toHaveAttribute('aria-orientation', 'vertical')
    expect(x).toHaveAttribute('tabindex', '0')
    expect(y).toHaveAttribute('tabindex', '-1')
    expect(x).toHaveAttribute('aria-roledescription', '2D slider')
    expect(x).toHaveAttribute('aria-valuetext', 'custom saturation')
    expect(x).toHaveAttribute('aria-label', 'Color, Saturation')
    expect(y).toHaveAttribute('aria-label', 'Color, Brightness')
    expect(x.id).not.toBe(y.id)
    await user.click(x)
    expect(thumb).toHaveAttribute('data-focused')
    await user.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(y)
    expect(changes.at(-1).details.channel).toBe('brightness')
    expect(thumb.style.left).not.toBe('')
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(x)
    expect(changes.at(-1).details.channel).toBe('saturation')
    x.blur()
    await flush()
    expect(thumb).not.toHaveAttribute('data-focused')
  })

  it('sets the color from a pointer on the Area and the slider, and marks the drag', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        locale="en-US"
        defaultValue="#6699cc"
        (valueChange)="changes.push($event)"
        (valueCommitted)="commits.push($event)"
      >
        <div hamurColorPickerArea data-testid="area">
          <div hamurColorPickerAreaThumb data-testid="thumb"></div>
        </div>
        <div hamurColorPickerChannelSlider channel="alpha" data-testid="slider">
          <div hamurColorPickerChannelSliderThumb data-testid="sthumb"></div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      commits = commits
    }
    await render(Host)
    const area = screen.getByTestId('area')
    box(area)
    const send = (target: Element, type: string, x: number, y: number, buttons = 1) =>
      fireEvent(
        target,
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: type === 'pointermove' ? -1 : 0,
          buttons,
          clientX: x,
          clientY: y,
        }),
      )
    await send(area, 'pointerdown', 20, 80)
    expect(area).toHaveAttribute('data-dragging')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-dragging')
    expect(changes.at(-1).details.reason).toBe('track-press')
    await send(area, 'pointermove', 60, 40)
    expect(changes.at(-1).details.reason).toBe('drag')
    await send(area, 'pointerup', 60, 40, 0)
    expect(area).not.toHaveAttribute('data-dragging')
    expect(commits.at(-1).details.reason).toBe('drag')
    const slider = screen.getByTestId('slider')
    box(slider)
    const before = changes.length
    await send(slider, 'pointerdown', 50, 10)
    expect(changes.length).toBeGreaterThan(before)
    expect(changes.at(-1).details.channel).toBe('alpha')
    await send(slider, 'pointerup', 50, 10, 0)
  })

  it('sets the hue from the Wheel inputs and places its thumb', async () => {
    const changes: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        locale="en-US"
        defaultValue="#ff0000"
        (valueChange)="changes.push($event)"
      >
        <div hamurColorPickerWheel step="10" largeStep="50" data-testid="wheel">
          <div hamurColorPickerWheelThumb data-testid="thumb"></div>
        </div>
        <div hamurColorPickerChannelSlider channel="saturation" data-testid="slider">
          <div
            hamurColorPickerChannelSliderThumb
            [getAriaValueText]="text"
            data-testid="sthumb"
          ></div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      text = (channel: string) => `value of ${channel}`
    }
    const { user } = await render(Host)
    const wheel = range(screen.getByTestId('thumb'))
    expect(wheel).toHaveAttribute('aria-valuemax', '360')
    expect(screen.getByTestId('thumb').style.left).not.toBe('')
    await user.click(wheel)
    await user.keyboard('{ArrowRight}')
    expect(changes.at(-1).details.channel).toBe('hue')
    expect(wheel.value).toBe('10')
    await user.keyboard('{PageUp}')
    expect(wheel.value).toBe('60')
    expect(range(screen.getByTestId('sthumb'))).toHaveAttribute(
      'aria-valuetext',
      'value of saturation',
    )
  })

  it('follows the text direction on a horizontal slider', async () => {
    @Component({
      imports: [ColorPicker, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
          <div hamurColorPickerRoot aria-label="Color" locale="en-US" defaultValue="#6699cc">
            <div hamurColorPickerChannelSlider channel="hue">
              <div hamurColorPickerChannelSliderThumb data-testid="thumb"></div>
            </div>
          </div>
        </div>
        <div hamurColorPickerRoot aria-label="Color" locale="en-US" defaultValue="#6699cc">
          <div hamurColorPickerChannelSlider channel="hue">
            <div hamurColorPickerChannelSliderThumb data-testid="ltr"></div>
          </div>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const rtl = range(screen.getByTestId('thumb'))
    const ltr = range(screen.getByTestId('ltr'))
    const start = Number(rtl.value)
    await user.click(rtl)
    await user.keyboard('{ArrowRight}')
    const moved = Number(rtl.value)
    await user.click(ltr)
    await user.keyboard('{ArrowRight}')
    expect(Math.sign(moved - start)).toBe(-Math.sign(Number(ltr.value) - start))
  })

  it('commits the Input text on Enter, blur and paste, and marks text that is not a color', async () => {
    const changes: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        aria-label="Color"
        locale="en-US"
        defaultValue="#6699cc"
        (valueChange)="changes.push($event)"
      >
        <input hamurColorPickerInput [format]="'rgb'" data-testid="rgb" />
        <input hamurColorPickerInput aria-label="Hex" data-testid="hex" />
        <span hamurColorPickerValue data-testid="value"></span>
      </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    const hex = screen.getByTestId('hex') as HTMLInputElement
    const rgb = screen.getByTestId('rgb') as HTMLInputElement
    expect(hex.value).toBe(BLUE)
    expect(rgb.value).toMatch(/^rgb\(/)
    expect(rgb.getAttribute('aria-label')).toBe('Color')
    expect(hex).toHaveAccessibleName('Hex')
    await user.clear(hex)
    await user.type(hex, '#ff0000{Enter}')
    expect(changes.at(-1).value).toBe('#ff0000')
    expect(changes.at(-1).details.reason).toBe('keyboard')
    expect(screen.getByTestId('value').textContent).toBe('#ff0000')
    await user.clear(hex)
    await user.type(hex, 'nonsense')
    expect(hex).toHaveAttribute('aria-invalid', 'true')
    expect(hex).toHaveAttribute('data-invalid')
    await user.keyboard('{Escape}')
    expect(hex.value).toBe('#ff0000')
    expect(hex).not.toHaveAttribute('aria-invalid')
    await user.clear(hex)
    await user.type(hex, '#00ff00')
    await user.tab()
    expect(changes.at(-1).value).toBe('#00ff00')
    await user.clear(hex)
    await user.tab()
    expect(changes.at(-1).value).toBeNull()
    expect(screen.getByTestId('value').textContent).toBe('')
    await user.click(hex)
    await user.paste('#0000ff')
    expect(changes.at(-1).value).toBe('#0000ff')
    expect(changes.at(-1).details.reason).toBe('input-paste')
  })

  it('changes a channel from a ChannelInput and names it', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<div
        hamurColorPickerRoot
        locale="en-US"
        defaultValue="#6699cc"
        (valueChange)="changes.push($event)"
        (valueCommitted)="commits.push($event)"
      >
        <input hamurColorPickerChannelInput channel="red" step="5" data-testid="red" />
        <input hamurColorPickerChannelInput channel="green" aria-label="G" data-testid="green" />
      </div>`,
    })
    class Host {
      changes = changes
      commits = commits
    }
    const { user } = await render(Host)
    const red = screen.getByTestId('red') as HTMLInputElement
    expect(red).toHaveAccessibleName('Red')
    expect(red.value).toBe('102')
    await user.click(red)
    await user.keyboard('{ArrowUp}')
    expect(red.value).toBe('107')
    expect(changes.at(-1).details.channel).toBe('red')
    expect(changes.at(-1).details.reason).toBe('keyboard')
    expect(commits.at(-1).details.reason).toBe('keyboard')
    await user.clear(red)
    await user.type(red, '200')
    await user.tab()
    expect(changes.at(-1).value).toBe('#c899cc')
    expect(changes.at(-1).details.reason).toBe('input-blur')
    expect(red.value).toBe('200')
  })

  it('shows the color as text in a format, with a function or content of its own', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerRoot locale="en-US" defaultValue="#6699cc" aria-label="Color">
          <span hamurColorPickerValue data-testid="hex"></span>
          <span hamurColorPickerValue [format]="'rgb'" data-testid="rgb"></span>
          <span hamurColorPickerValue [children]="fn" data-testid="fn"></span>
          <span hamurColorPickerValue data-testid="own">mine</span>
        </div>
        <div hamurColorPickerRoot locale="en-US" aria-label="Empty">
          <span hamurColorPickerValue [children]="fn" data-testid="empty"></span>
        </div>`,
    })
    class Host {
      fn = (value: string | null) => `<${value}>`
    }
    await render(Host)
    expect(screen.getByTestId('hex').textContent).toBe(BLUE)
    expect(screen.getByTestId('rgb').textContent).toMatch(/^rgb\(/)
    expect(screen.getByTestId('fn').textContent).toBe(`<${BLUE}>`)
    expect(screen.getByTestId('own').textContent).toBe('mine')
    expect(screen.getByTestId('empty').textContent).toBe('<null>')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-empty')
  })

  it.skipIf(!isJSDOM)(
    'renders an EyeDropper that stays focusable where the browser lacks the API',
    async () => {
      @Component({
        imports: [ColorPicker],
        template: `<div
          hamurColorPickerRoot
          locale="en-US"
          aria-label="Color"
          defaultValue="#6699cc"
        >
          <button hamurColorPickerEyeDropper data-testid="eye"></button>
          <button
            hamurColorPickerEyeDropper
            aria-label="Pick"
            [focusableWhenDisabled]="false"
            data-testid="named"
          ></button>
          <span hamurColorPickerEyeDropper [nativeButton]="false" data-testid="span">pick</span>
        </div>`,
      })
      class Host {}
      await render(Host)
      const eye = screen.getByTestId('eye')
      expect(eye).toHaveAccessibleName('Pick a color from the screen')
      expect(eye).toHaveAttribute('aria-disabled', 'true')
      expect(eye).toHaveAttribute('data-unsupported')
      expect(eye).not.toHaveAttribute('disabled')
      expect(screen.getByTestId('named')).toHaveAccessibleName('Pick')
      expect(screen.getByTestId('named')).toBeDisabled()
      expect(screen.getByTestId('span')).toHaveAttribute('role', 'button')
      expect(screen.getByTestId('span')).toHaveAccessibleName('pick')
    },
  )

  it('submits the color in a hidden input after the Root, resets with the form and takes an autofill', async () => {
    const refs: (HTMLInputElement | null)[] = []
    const changes: any[] = []
    @Component({
      imports: [ColorPicker],
      template: `<form id="f" data-testid="form"></form>
        <div
          hamurColorPickerRoot
          aria-label="Color"
          locale="en-US"
          name="color"
          form="f"
          required
          defaultValue="#6699cc"
          [inputRef]="ref"
          (valueChange)="changes.push($event)"
          data-testid="root"
        >
          <input hamurColorPickerInput data-testid="text" />
        </div>
        <div hamurColorPickerRoot aria-label="Plain" locale="en-US" data-testid="plain"></div>`,
    })
    class Host {
      ref = (element: HTMLInputElement | null) => refs.push(element)
      changes = changes
    }
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    const hidden = screen.getByTestId('root').nextElementSibling as HTMLInputElement
    expect(hidden).toHaveAttribute('name', 'color')
    expect(refs[0]).toBe(hidden)
    expect(hidden.value).toBe(BLUE)
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden).toHaveAttribute('form', 'f')
    expect(hidden).toBeRequired()
    expect(Array.from(new FormData(form).entries())).toEqual([['color', BLUE]])
    expect(screen.getByTestId('plain').nextElementSibling).toHaveAttribute('type', 'hidden')
    const text = screen.getByTestId('text') as HTMLInputElement
    await user.clear(text)
    await user.type(text, '#ff0000{Enter}')
    expect(hidden.value).toBe('#ff0000')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flush()
    expect(changes.at(-1).value).toBe(BLUE)
    expect(changes.at(-1).details.reason).toBe('none')
    expect(text.value).toBe(BLUE)
    hidden.value = '#00ff00'
    await fireEvent.input(hidden)
    await fireEvent.change(hidden)
    expect(changes.at(-1).value).toBe('#00ff00')
    expect(changes.at(-1).details.reason).toBe('none')
    hidden.value = 'not a color'
    await fireEvent.input(hidden)
    await fireEvent.change(hidden)
    expect(changes.at(-1).value).toBe('#00ff00')
    hidden.focus()
    expect(document.activeElement).toBe(text)
  })

  it('shows the state of a Field, names every part with its label and validates when focus leaves', async () => {
    const validate = vi.fn((value: unknown) => (value === '#ff0000' ? 'No red' : null))
    @Component({
      imports: [Field, ColorPicker],
      template: `<div
        hamurFieldRoot
        name="color"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <span hamurFieldLabel data-testid="label">Background</span>
        <div hamurColorPickerRoot locale="en-US" defaultValue="#6699cc" data-testid="root">
          <button hamurColorPickerTrigger data-testid="trigger"></button>
          <ng-template hamurColorPickerPortal>
            <div hamurColorPickerPositioner>
              <div hamurColorPickerPopup data-testid="popup">
                <div hamurColorPickerChannelSlider channel="hue">
                  <div hamurColorPickerChannelSliderThumb data-testid="thumb"></div>
                </div>
                <input hamurColorPickerInput data-testid="text" />
              </div>
            </div>
          </ng-template>
        </div>
        <p hamurFieldDescription data-testid="description">Pick one</p>
        <button data-testid="after">after</button>
      </div>`,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    const label = screen.getByTestId('label')
    const hidden = screen
      .getByTestId('field')
      .querySelector('input[name="color"]') as HTMLInputElement
    expect(root).toHaveAttribute('aria-labelledby', label.id)
    expect(hidden).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(screen.getByTestId('trigger').getAttribute('aria-labelledby')).toBe(
      `${label.id} ${screen.getByTestId('trigger').id}`,
    )
    await user.click(screen.getByTestId('trigger'))
    await flush()
    expect(screen.getByTestId('popup')).toHaveAttribute('aria-labelledby', label.id)
    const hue = range(screen.getByTestId('thumb'))
    expect(hue.getAttribute('aria-labelledby')).toBe(`${label.id} ${hue.id}`)
    expect(root).toHaveAttribute('data-focused')
    await user.click(hue)
    await user.keyboard('{ArrowRight}')
    expect(root).toHaveAttribute('data-dirty')
    expect(root).toHaveAttribute('data-filled')
    expect(root).not.toHaveAttribute('data-touched')
    await user.click(screen.getByTestId('after'))
    await flush()
    expect(root).toHaveAttribute('data-touched')
    expect(validate).toHaveBeenCalled()
    expect(root).not.toHaveAttribute('aria-invalid')
    await user.click(screen.getByTestId('trigger'))
    await flush()
    const text = screen.getByTestId('text') as HTMLInputElement
    await user.clear(text)
    await user.type(text, '#ff0000{Enter}')
    await user.click(screen.getByTestId('after'))
    await flush()
    expect(root).toHaveAttribute('data-invalid')
    expect(hidden).toHaveAttribute('aria-invalid', 'true')
  })

  it('is disabled by its Field and flushes pending Input text before the popup closes', async () => {
    const changes: any[] = []
    @Component({
      imports: [Field, ColorPicker],
      template: `<div hamurFieldRoot disabled>
          <div hamurColorPickerRoot locale="en-US" aria-label="Off" data-testid="off">
            <button hamurColorPickerTrigger data-testid="off-trigger"></button>
          </div>
        </div>
        <div
          hamurColorPickerRoot
          locale="en-US"
          aria-label="On"
          defaultValue="#6699cc"
          (valueChange)="changes.push($event)"
        >
          <button hamurColorPickerTrigger data-testid="trigger"></button>
          <ng-template hamurColorPickerPortal>
            <div hamurColorPickerPositioner>
              <div hamurColorPickerPopup>
                <input hamurColorPickerInput data-testid="text" />
                <button hamurColorPickerClose data-testid="close">Done</button>
              </div>
            </div>
          </ng-template>
        </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('off-trigger')).toBeDisabled()
    await user.click(screen.getByTestId('trigger'))
    await flush()
    const text = screen.getByTestId('text') as HTMLInputElement
    await user.clear(text)
    await user.type(text, '#123456')
    expect(changes).toHaveLength(0)
    await user.click(screen.getByTestId('close'))
    await flush()
    expect(changes.at(-1).value).toBe('#123456')
  })

  it('throws for a part outside a Root', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerArea><div hamurColorPickerAreaThumb></div></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/ColorPicker parts must be placed within/)
  })

  it('throws for a thumb outside its surface', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerRoot aria-label="Color">
        <div hamurColorPickerAreaThumb></div>
      </div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/must be placed within <ColorPicker\.Area>/)
  })

  it('shows the picker color in a Swatch and its inline value', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div hamurColorPickerRoot locale="en-US" aria-label="Color" defaultValue="#6699cc">
        <div hamurColorPickerSwatch data-testid="swatch"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const swatch = screen.getByTestId('swatch')
    expect(swatch).toHaveAttribute('role', 'img')
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
  })
})
