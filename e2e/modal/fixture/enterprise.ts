import { Component, inject, input, signal } from '@angular/core';
import { injectModal } from '@rivinia/modal';
import { RiviniaSelectComponent } from '@rivinia/select/ui';
import { tableColumn } from '@rivinia/table';
import { RiviniaTableComponent } from '@rivinia/table/ui';
import { RiviniaToast } from '@rivinia/toast';
import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';

interface Vehicle {
  id: string;
  name: string;
  quantity: number;
}
@Component({
  selector: 'modal-enterprise-case',
  imports: [RiviniaSelectComponent, RiviniaTableComponent, RiviniaToastViewportComponent],
  providers: [RiviniaToast],
  template: `
    <form class="enterprise" id="enterprise-form" (submit)="save($event)">
      <h3>{{ name() }}</h3>
      <label>Company name <input value="Example transport" required /></label>
      <rv-select
        controlId="enterprise-dept"
        label="Department"
        [options]="departments"
        [keyOf]="keyOf"
      />
      @for (section of sections; track section) {
        <fieldset>
          <legend>Section {{ section + 1 }}</legend>
          <div class="fields">
            @for (field of fields; track field) {
              <label
                >Field {{ section * fields.length + field + 1 }} <input [value]="'Sample ' + field"
              /></label>
            }
          </div>
          @if (section < 3) {
            <rv-table [rows]="vehicles" [columns]="columns" rowKey="id" />
          }
        </fieldset>
      }
      <label>Attachments <input type="file" multiple /></label>
      <button type="button" (click)="notify()">Interactive notification</button>
      <output data-testid="retry-count">{{ retries() }}</output>
    </form>
    <rv-toast-viewport />
  `,
  styles: `
    .enterprise {
      display: grid;
      gap: 1rem;
      min-inline-size: 0;
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
      gap: 0.75rem;
    }
    fieldset {
      min-inline-size: 0;
      border: 1px solid var(--rv-color-border, #d7dee8);
      border-radius: 0.5rem;
    }
    label {
      display: grid;
      gap: 0.25rem;
    }
    input,
    button {
      font: inherit;
      min-inline-size: 0;
      color: inherit;
      background: var(--rv-color-surface, #fff);
      border: 1px solid var(--rv-color-border, #d7dee8);
      padding: 0.5rem;
      border-radius: 0.375rem;
    }
  `,
})
export class EnterpriseCase {
  readonly name = input('Carrier registration');
  protected readonly modal = injectModal<string>();
  private readonly toast = inject(RiviniaToast);
  protected readonly retries = signal(0);
  protected readonly sections = Array.from({ length: 5 }, (_, i) => i);
  protected readonly fields = Array.from({ length: 20 }, (_, i) => i);
  protected readonly departments = [
    { key: 'ops', value: 'ops', label: 'Operations' },
    { key: 'fin', value: 'fin', label: 'Finance' },
  ];
  protected readonly keyOf = (value: string) => value;
  protected readonly vehicles: readonly Vehicle[] = Array.from({ length: 8 }, (_, i) => ({
    id: `V-${String(i + 1)}`,
    name: 'Cargo vehicle',
    quantity: i + 1,
  }));
  protected readonly columns = [
    tableColumn<Vehicle>().accessor('id', { header: 'Vehicle ID' }),
    tableColumn<Vehicle>().accessor('name', { header: 'Vehicle' }),
    tableColumn<Vehicle>().accessor('quantity', { header: 'Quantity' }),
  ];
  protected notify(): void {
    this.toast.error({
      message: 'Retry the request',
      duration: 0,
      action: {
        label: 'Retry',
        dismissAfterPress: true,
        onPress: () => {
          this.retries.update((n) => n + 1);
        },
      },
    });
  }
  protected save(event: Event): void {
    event.preventDefault();
    this.modal.$implicit.confirm('enterprise-saved').catch(() => {
      /* fixture records terminal result */
    });
  }
}
