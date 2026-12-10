import {
  Component,
  Directive,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  input,
  signal,
} from '@angular/core'
import type { OnInit } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../src/checkbox'
import { CheckboxGroup } from '../src/checkbox-group'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { isJSDOM, render, screen } from './helpers'

/** Renders its template in another container, like a portal: the injector stays the declaration's. */
@Directive({ selector: 'ng-template[testPortalTo]' })
class TestPortalTo implements OnInit {
  readonly testPortalTo = input.required<HTMLElement>()
  constructor(
    private readonly template: TemplateRef<unknown>,
    private readonly viewContainer: ViewContainerRef,
  ) {}
  ngOnInit() {
    const view = this.viewContainer.createEmbeddedView(this.template)
    for (const node of view.rootNodes) {
      this.testPortalTo().append(node)
    }
  }
}

describe('CheckboxGroup smoke', () => {
  it('shares the value with its checkboxes and emits changes', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div
        hamurCheckboxGroup
        data-testid="group"
        [defaultValue]="['a']"
        (valueChange)="onChange($event.value, $event.details)"
      >
        <span hamurCheckboxRoot value="a" data-testid="a"></span>
        <span hamurCheckboxRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const group = screen.getByTestId('group')
    expect(group).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByTestId('b'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toEqual(['a', 'b'])
    await user.click(screen.getByTestId('a'))
    expect(onChange.mock.calls[1][0]).toEqual(['b'])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
  })

  it('disables its checkboxes and reports the field state', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup, Field],
      template: `<div hamurFieldRoot name="fruits" data-testid="field">
        <div hamurCheckboxGroup disabled data-testid="group">
          <span hamurCheckboxRoot value="a" data-testid="a"></span>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
  })

  it('controls the children from a parent checkbox, with aria-controls', async () => {
    const allValues = ['a', 'b', 'c']
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div
        hamurCheckboxGroup
        [allValues]="allValues"
        (valueChange)="onChange($event.value)"
      >
        <span hamurCheckboxRoot parent data-testid="parent"></span>
        @for (v of allValues; track v) {
          <span hamurCheckboxRoot [value]="v" [attr.data-testid]="v"></span>
        }
      </div>`,
    })
    class Host {
      allValues = allValues
      onChange = vi.fn()
    }
    const { user, component } = await render(Host)
    const parent = screen.getByTestId('parent')
    expect(parent).toHaveAttribute('data-parent')
    expect(parent).toHaveAttribute('aria-checked', 'false')
    expect(parent.getAttribute('aria-controls')).toBe(
      allValues.map((v) => screen.getByTestId(v).id).join(' '),
    )
    await user.click(screen.getByTestId('a'))
    expect(parent).toHaveAttribute('aria-checked', 'mixed')
    expect(parent).toHaveAttribute('data-indeterminate')
    await user.click(parent)
    expect(component.onChange.mock.calls.at(-1)?.[0]).toEqual(['a', 'b', 'c'])
    expect(parent).toHaveAttribute('aria-checked', 'true')
    await user.click(parent)
    expect(component.onChange.mock.calls.at(-1)?.[0]).toEqual([])
    expect(parent).toHaveAttribute('aria-checked', 'false')
  })

  it('drops an unmounted child from aria-controls, and names a child that mounts later', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div hamurCheckboxGroup [allValues]="['a', 'b']">
        <span hamurCheckboxRoot parent data-testid="parent"></span>
        <span hamurCheckboxRoot value="a" data-testid="a"></span>
        @if (showB()) {
          <span hamurCheckboxRoot value="b" data-testid="b"></span>
        }
      </div>`,
    })
    class Host {
      showB = signal(false)
    }
    const { component, flush } = await render(Host)
    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-controls')).toBe(screen.getByTestId('a').id)
    component.showB.set(true)
    await flush()
    expect(parent.getAttribute('aria-controls')).toBe(
      `${screen.getByTestId('a').id} ${screen.getByTestId('b').id}`,
    )
    component.showB.set(false)
    await flush()
    expect(parent.getAttribute('aria-controls')).toBe(screen.getByTestId('a').id)
  })
})

describe('CheckboxGroup back-to-back events (zoneless)', () => {
  it('starts each click from the value the previous one set, for a controlled group', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div
        hamurCheckboxGroup
        [value]="value()"
        [allValues]="['a', 'b', 'c']"
        (valueChange)="value.set($event.value)"
      >
        <span hamurCheckboxRoot parent data-testid="parent"></span>
        <span hamurCheckboxRoot value="a" data-testid="a"></span>
        <span hamurCheckboxRoot value="b" data-testid="b"></span>
        <span hamurCheckboxRoot value="c" data-testid="c"></span>
      </div>`,
    })
    class Host {
      value = signal(['a'])
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('parent')).toHaveAttribute('aria-checked', 'mixed')
    screen.getByTestId('b').click()
    screen.getByTestId('c').click()
    await flush()
    expect(component.value()).toEqual(['a', 'b', 'c'])
    expect(screen.getByTestId('parent')).toHaveAttribute('aria-checked', 'true')
  })

  it('does the same for a group without allValues', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div hamurCheckboxGroup [value]="value()" (valueChange)="value.set($event.value)">
        <span hamurCheckboxRoot value="a"></span>
        <span hamurCheckboxRoot value="b"></span>
      </div>`,
    })
    class Host {
      value = signal<string[]>([])
    }
    const { component, flush, container } = await render(Host)
    const [a, b] = Array.from(container.querySelectorAll<HTMLElement>('[role=checkbox]'))
    a.click()
    b.click()
    a.click()
    await flush()
    expect(component.value()).toEqual(['b'])
  })
})

describe('CheckboxGroup in a Field', () => {
  it('labels the group rather than pointing Field.Label at one checkbox inside it', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup, Field],
      template: `<div hamurFieldRoot name="apples">
        <label hamurFieldLabel data-testid="label">Apples</label>
        <div hamurCheckboxGroup data-testid="group">
          <span hamurCheckboxRoot value="fuji"></span>
          <span hamurCheckboxRoot value="gala"></span>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const label = screen.getByTestId('label')
    expect(label).not.toHaveAttribute('for')
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', label.id)
  })

  it('gives each item its own label, and parent aria-controls names the children', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup, Field],
      template: `<div hamurFieldRoot name="apple">
        <div hamurCheckboxGroup [allValues]="['fuji']">
          <div hamurFieldItem>
            <label hamurFieldLabel data-testid="label-parent">All</label>
            <span hamurCheckboxRoot parent data-testid="parent"></span>
          </div>
          <div hamurFieldItem>
            <label hamurFieldLabel data-testid="label-fuji">Fuji</label>
            <span hamurCheckboxRoot value="fuji" data-testid="fuji"></span>
          </div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    for (const [label, control] of [
      ['label-parent', 'parent'],
      ['label-fuji', 'fuji'],
    ]) {
      const hidden = screen.getByTestId(control).nextElementSibling as HTMLInputElement
      expect(screen.getByTestId(label)).toHaveAttribute('for', hidden.id)
      expect(screen.getByTestId(control)).toHaveAttribute(
        'aria-labelledby',
        screen.getByTestId(label).id,
      )
    }
    expect(screen.getByTestId('parent')).toHaveAttribute(
      'aria-controls',
      screen.getByTestId('fuji').id,
    )
  })

  it('marks the field filled and dirty from the group value', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup, Field],
      template: `<div hamurFieldRoot name="fruits" data-testid="field">
        <div hamurCheckboxGroup>
          <span hamurCheckboxRoot value="a" data-testid="a"></span>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const field = screen.getByTestId('field')
    expect(field).not.toHaveAttribute('data-filled')
    await user.click(screen.getByTestId('a'))
    expect(field).toHaveAttribute('data-filled')
    expect(field).toHaveAttribute('data-dirty')
    await user.click(screen.getByTestId('a'))
    expect(field).not.toHaveAttribute('data-filled')
    expect(field).not.toHaveAttribute('data-dirty')
  })
})

describe('CheckboxGroup form values (translated portals)', () => {
  // The upstream tests portal with `ReactDOM.createPortal`; `testPortalTo` renders a template in
  // another container with the declaration's injector.
  it('includes a context-portaled checkbox without native form association', async () => {
    const onSubmit = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    @Component({
      imports: [Checkbox, CheckboxGroup, Field, Form, TestPortalTo],
      template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
        <div hamurFieldRoot name="fruits">
          <div hamurCheckboxGroup [defaultValue]="['apple']">
            <ng-template [testPortalTo]="container"
              ><span hamurCheckboxRoot value="apple"></span
            ></ng-template>
          </div>
        </div>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      container = container
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Submit'))
    expect(onSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    expect(container.querySelector('input')).not.toBe(null)
    container.remove()
  })

  it('includes a group fully portaled outside the form element', async () => {
    const onSubmit = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    @Component({
      imports: [Checkbox, CheckboxGroup, Field, Form, TestPortalTo],
      template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
        <ng-template [testPortalTo]="container">
          <div hamurFieldRoot name="fruits">
            <div hamurCheckboxGroup [defaultValue]="['apple', 'banana']">
              <span hamurCheckboxRoot value="apple"></span>
              <span hamurCheckboxRoot value="banana" disabled></span>
            </div>
          </div>
        </ng-template>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      container = container
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Submit'))
    expect(onSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    container.remove()
  })

  it('includes a portaled checkbox explicitly associated with the Form', async () => {
    const onSubmit = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    @Component({
      imports: [Checkbox, CheckboxGroup, Field, Form, TestPortalTo],
      template: `<form hamurForm id="current-form" (formSubmit)="onSubmit($event.values)">
        <div hamurFieldRoot name="fruits">
          <div hamurCheckboxGroup [defaultValue]="['apple']">
            <ng-template [testPortalTo]="container"
              ><span hamurCheckboxRoot value="apple" form="current-form"></span
            ></ng-template>
          </div>
        </div>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      container = container
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Submit'))
    expect(onSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
    container.remove()
  })
})

describe.skipIf(isJSDOM)('CheckboxGroup focus on Form errors (translated)', () => {
  it('focuses the first checkbox when the field receives an error from Form', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup, Field, Form],
      template: `<form
        hamurForm
        [errors]="errors()"
        (submit)="$event.preventDefault(); errors.set({ group: 'server error' })"
      >
        <div hamurFieldRoot name="group" data-testid="field">
          <div hamurCheckboxGroup [defaultValue]="['one']">
            <div hamurFieldItem><span hamurCheckboxRoot value="one" data-testid="one"></span></div>
            <div hamurFieldItem><span hamurCheckboxRoot value="two"></span></div>
          </div>
          <div hamurFieldError data-testid="error"></div>
        </div>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      errors = signal<Record<string, string>>({})
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Submit'))
    const [checkbox1] = screen.getAllByRole('checkbox')
    expect(checkbox1).toHaveFocus()
    expect(checkbox1).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('error')).toHaveTextContent('server error')
  })

  it.skipIf(isJSDOM)(
    'validates and focuses required portaled checkboxes within the form',
    async () => {
      const onSubmit = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      @Component({
        imports: [Checkbox, CheckboxGroup, Field, Form, TestPortalTo],
        template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
          <div hamurFieldRoot name="group">
            <div hamurCheckboxGroup [defaultValue]="[]">
              <ng-template [testPortalTo]="container"
                ><span hamurCheckboxRoot value="portaled" required data-testid="portaled"></span
              ></ng-template>
              <span hamurCheckboxRoot value="current"></span>
            </div>
          </div>
          <button type="submit">Submit</button>
        </form>`,
      })
      class Host {
        container = container
        onSubmit = onSubmit
      }
      const { user } = await render(Host)
      await user.click(screen.getByText('Submit'))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('portaled')).toHaveFocus()
      await user.click(screen.getByTestId('portaled'))
      await user.click(screen.getByText('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      container.remove()
    },
  )

  it.skipIf(isJSDOM)(
    'ignores a checkbox portaled into another form without a form attribute',
    async () => {
      const onSubmit = vi.fn()
      const externalForm = document.createElement('form')
      document.body.append(externalForm)
      @Component({
        imports: [Checkbox, CheckboxGroup, Field, Form, TestPortalTo],
        template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
          <div hamurFieldRoot name="group">
            <div hamurCheckboxGroup [defaultValue]="[]">
              <ng-template [testPortalTo]="externalForm"
                ><span hamurCheckboxRoot value="external" required></span
              ></ng-template>
            </div>
          </div>
          <button type="submit">Submit</button>
        </form>`,
      })
      class Host {
        externalForm = externalForm
        onSubmit = onSubmit
      }
      const { user } = await render(Host)
      await user.click(screen.getByText('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      externalForm.remove()
    },
  )
})

describe('CheckboxGroup public members', () => {
  it('shares its value, disabled state and setter through `context`, as a consumer reads them', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div
        hamurCheckboxGroup
        #group="hamurCheckboxGroup"
        [defaultValue]="['a']"
        [allValues]="['a', 'b']"
        [disabled]="off()"
      >
        <span hamurCheckboxRoot value="a" data-testid="a"></span>
        <span hamurCheckboxRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {
      off = signal(false)
      @ViewChild('group', { static: true }) group!: CheckboxGroup
    }
    const { component, flush, user } = await render(Host)
    const { context } = component.group
    expect(context.value()).toEqual(['a'])
    expect(context.allValues()).toEqual(['a', 'b'])
    expect(context.disabled()).toBe(false)
    expect(context.getController()).toBe(context.parent())
    await user.click(screen.getByTestId('b'))
    expect(context.value()).toEqual(['a', 'b'])
    context.setValue(['b'], { isCanceled: false } as never)
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
    component.off.set(true)
    await flush()
    expect(context.disabled()).toBe(true)
  })

  it('shows a child id registered by hand through `context.parent` in the parent checkbox', async () => {
    @Component({
      imports: [Checkbox, CheckboxGroup],
      template: `<div hamurCheckboxGroup #group="hamurCheckboxGroup" [allValues]="['a', 'b']">
        <span hamurCheckboxRoot parent data-testid="parent"></span>
        <span hamurCheckboxRoot value="a" data-testid="a"></span>
        <span hamurCheckboxRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {
      @ViewChild('group', { static: true }) group!: CheckboxGroup
    }
    const { component, flush } = await render(Host)
    const parent = screen.getByTestId('parent')
    const own = screen.getByTestId('a').id
    const other = screen.getByTestId('b').id
    expect(parent.getAttribute('aria-controls')?.split(' ')).toContain(own)
    expect(parent.getAttribute('aria-controls')?.split(' ')).not.toContain('manual-id')
    const release = component.group.context.parent().registerChildId('a', 'manual-id')
    await flush()
    expect(parent.getAttribute('aria-controls')?.split(' ')).toEqual([own, 'manual-id', other])
    release()
    await flush()
    expect(parent.getAttribute('aria-controls')?.split(' ')).toEqual([own, other])
  })
})
