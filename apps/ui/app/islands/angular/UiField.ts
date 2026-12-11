import { Component } from '@angular/core'
import { SelectPortal } from '@hamur/ui-angular/select'
import { Button } from '@hamur/ui/angular/button/button'
import { Checkbox } from '@hamur/ui/angular/checkbox/checkbox'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from '@hamur/ui/angular/field/field'
import { Input } from '@hamur/ui/angular/input/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hamur/ui/angular/select/select'
import { Textarea } from '@hamur/ui/angular/textarea/textarea'

// shadcn's demo also has a FieldDescription under each FieldLegend. This item's FieldDescription
// is Base UI's Field.Description, which needs a Field, so the preview leaves those two out.

const months = Array.from({ length: 12 }, (_, i) => {
  const value = String(i + 1).padStart(2, '0')
  return { label: value, value }
})
const years = ['2024', '2025', '2026', '2027', '2028', '2029'].map((value) => ({
  label: value,
  value,
}))

@Component({
  selector: 'ui-field-demo',
  imports: [
    Button,
    Checkbox,
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSeparator,
    FieldSet,
    Input,
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectPortal,
    SelectTrigger,
    SelectValue,
    Textarea,
  ],
  template: `
    <div class="w-full max-w-md">
      <form (submit)="$event.preventDefault()">
        <div uiFieldGroup>
          <fieldset uiFieldSet>
            <div uiFieldLegend>Payment Method</div>
            <div uiFieldGroup>
              <div uiField>
                <label uiFieldLabel>Name on Card</label>
                <input uiInput placeholder="Evil Rabbit" required />
              </div>
              <div uiField>
                <label uiFieldLabel>Card Number</label>
                <input uiInput placeholder="1234 5678 9012 3456" required />
                <p uiFieldDescription>Enter your 16-digit card number</p>
              </div>
              <div class="grid grid-cols-3 gap-4">
                <div uiField>
                  <label uiFieldLabel>Month</label>
                  <ng-container uiSelect [items]="months">
                    <button uiSelectTrigger><span uiSelectValue placeholder="MM"></span></button>
                    <ng-template hamurSelectPortal>
                      <div uiSelectContent>
                        <div uiSelectGroup>
                          @for (month of months; track month.value) {
                            <div uiSelectItem [value]="month.value">{{ month.label }}</div>
                          }
                        </div>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>
                <div uiField>
                  <label uiFieldLabel>Year</label>
                  <ng-container uiSelect [items]="years">
                    <button uiSelectTrigger><span uiSelectValue placeholder="YYYY"></span></button>
                    <ng-template hamurSelectPortal>
                      <div uiSelectContent>
                        <div uiSelectGroup>
                          @for (year of years; track year.value) {
                            <div uiSelectItem [value]="year.value">{{ year.label }}</div>
                          }
                        </div>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>
                <div uiField>
                  <label uiFieldLabel>CVV</label>
                  <input uiInput placeholder="123" required />
                </div>
              </div>
            </div>
          </fieldset>
          <div uiFieldSeparator></div>
          <fieldset uiFieldSet>
            <div uiFieldLegend>Billing Address</div>
            <div uiFieldGroup>
              <div uiField orientation="horizontal">
                <span uiCheckbox [defaultChecked]="true"></span>
                <label uiFieldLabel class="font-normal">Same as shipping address</label>
              </div>
            </div>
          </fieldset>
          <fieldset uiFieldSet>
            <div uiFieldGroup>
              <div uiField>
                <label uiFieldLabel for="field-demo-comments">Comments</label>
                <textarea
                  uiTextarea
                  id="field-demo-comments"
                  placeholder="Add any additional comments"
                  class="resize-none"
                ></textarea>
              </div>
            </div>
          </fieldset>
          <div uiField orientation="horizontal">
            <button uiButton type="submit">Submit</button>
            <button uiButton variant="outline" type="button">Cancel</button>
          </div>
        </div>
      </form>
    </div>
  `,
})
export default class Example {
  readonly months = months
  readonly years = years
}
