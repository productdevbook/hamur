import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { TransferList } from '@hamur/ui-angular/transfer-list'

@Component({
  selector: 'transfer-list-form-example',
  imports: [Form, Field, TransferList],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="toppings" class="field">
        <div hamurFieldLabel class="transfer-list-heading" [nativeLabel]="false">Toppings</div>
        <div
          hamurTransferListRoot
          class="transfer-list"
          [items]="toppings"
          [defaultValue]="chosen"
          required
        >
          <div hamurTransferListSource class="transfer-list-side">
            <div hamurTransferListLabel class="transfer-list-label">Available</div>
            <div hamurTransferListList #source="hamurTransferListList" class="transfer-list-list">
              @for (topping of source.shown(); track topping) {
                <div hamurTransferListItem class="transfer-list-item" [value]="topping">
                  <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                  <div hamurTransferListItemText class="transfer-list-item-text">{{ topping }}</div>
                </div>
              }
            </div>
            <div hamurTransferListEmpty class="transfer-list-empty">No topping left</div>
          </div>
          <div class="transfer-list-actions">
            <button hamurTransferListAction class="button" action="moveToTarget">Add</button>
            <button hamurTransferListAction class="button" action="moveToSource">Remove</button>
          </div>
          <div hamurTransferListTarget class="transfer-list-side">
            <div hamurTransferListLabel class="transfer-list-label">On the pizza</div>
            <div hamurTransferListList #target="hamurTransferListList" class="transfer-list-list">
              @for (topping of target.shown(); track topping) {
                <div hamurTransferListItem class="transfer-list-item" [value]="topping">
                  <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                  <div hamurTransferListItemText class="transfer-list-item-text">{{ topping }}</div>
                </div>
              }
            </div>
            <div hamurTransferListEmpty class="transfer-list-empty">Choose one topping or more</div>
          </div>
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <div class="row">
        <button class="button" type="submit">Order</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  toppings = ['Cheese', 'Mushrooms', 'Olives', 'Onions', 'Peppers', 'Tomatoes']
  chosen = ['Cheese']
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
