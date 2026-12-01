import {
  ApplicationRef,
  Component,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet, type Routes } from '@angular/router';
import { tableColumn } from '@rivinia/table';
import { RiviniaTableCellDirective, RiviniaTableComponent } from '@rivinia/table/ui';

interface Row {
  id: number;
  name: string;
  enabled: boolean;
  detail: { count: number };
}

const factory = tableColumn<Row>();
const name = factory.accessor('name', { header: 'Name', rowHeader: true });
const detail = factory.accessor('detail', { header: 'Count' });
const enabled = factory.accessor('enabled', { header: 'Enabled' });
const computed = factory.computed('double', {
  header: 'Double',
  accessor: (row) => row.detail.count * 2,
});
const id = factory.accessor('id', { header: 'ID' });

@Component({
  selector: 'hardening-table',
  imports: [RiviniaTableComponent, RiviniaTableCellDirective],
  encapsulation: ViewEncapsulation.None,
  styles: `
    .control {
      inline-size: 100%;
      border-collapse: collapse;
      color: CanvasText;
      background: Canvas;
      border: 1px solid GrayText;
    }
    .control :is(th, td, caption) {
      padding: 0.5rem 0.75rem;
      text-align: start;
    }
    .control :is(th, td) {
      border-block-end: 1px solid GrayText;
    }
    .control thead {
      background: ButtonFace;
    }
  `,
  template: `
    <button id="clear" type="button" (click)="render(0)">Clear</button>
    <button id="hundred" type="button" (click)="render(100)">100 rows</button>
    <button id="thousand" type="button" (click)="render(1000)">1,000 rows</button>
    <button id="ten-thousand" type="button" (click)="render(10000)">10,000 rows</button>
    @if (rows(); as records) {
      @if (plain) {
        <table class="control">
          <caption>
            Records
          </caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Name</th>
              <th scope="col">Count</th>
              <th scope="col">Enabled</th>
              <th scope="col">Double</th>
              <th scope="col">ID</th>
            </tr>
          </thead>
          <tbody>
            @for (row of records; track row.id; let i = $index) {
              <tr>
                <td>{{ i + 1 }}</td>
                <th scope="row">
                  <span>{{ row.name.toUpperCase() }} ({{ row.id }})</span>
                </th>
                <td>{{ row.detail.count }}</td>
                <td>{{ row.enabled ? 'Yes' : 'No' }}</td>
                <td>{{ format(row.detail.count * 2) }} / 3</td>
                <td>{{ row.id }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <rv-table [rows]="records" [columns]="columns" rowKey="id" caption="Records" showIndex>
          <ng-template [rvTableCell]="name" let-row let-value="value"
            ><span>{{ value.toUpperCase() }} ({{ row.id }})</span></ng-template
          >
          <ng-template [rvTableCell]="detail" let-value="value">{{ value.count }}</ng-template>
          <ng-template [rvTableCell]="enabled" let-value="value">{{
            value ? 'Yes' : 'No'
          }}</ng-template>
          <ng-template [rvTableCell]="computed" let-value="value" let-index="columnIndex"
            >{{ format(value) }} / {{ index }}</ng-template
          >
        </rv-table>
      }
    }
  `,
})
class TableFixture {
  readonly plain = inject(ActivatedRoute).snapshot.data['plain'] === true;
  readonly columns = [name, detail, enabled, computed, id];
  readonly name = name;
  readonly detail = detail;
  readonly enabled = enabled;
  readonly computed = computed;
  readonly rows = signal(this.generate(8));

  constructor() {
    const document = inject(DOCUMENT);
    inject(DestroyRef).onDestroy(() => {
      const root = document.documentElement;
      root.setAttribute(
        'data-destroyed',
        String(Number(root.getAttribute('data-destroyed') ?? 0) + 1),
      );
    });
  }

  format(value: number) {
    return value.toFixed(1);
  }

  render(size: number) {
    const start = performance.now();
    this.rows.set(this.generate(size));
    performance.measure('fixture-data', { start });
  }

  private generate(size: number): Row[] {
    return Array.from({ length: size }, (_, id) => ({
      id,
      name: 'record ' + String(id),
      enabled: id % 2 === 0,
      detail: { count: id },
    }));
  }
}

@Component({
  selector: 'hardening-route',
  imports: [TableFixture],
  template: `
    <button id="toggle" type="button" (click)="toggle()">Toggle</button>
    @if (shown()) {
      <hardening-table />
    }
  `,
})
class FixtureRoute {
  readonly shown = signal(true);
  toggle() {
    this.shown.update((shown) => !shown);
  }
}

@Component({ selector: 'hardening-away', template: '<p id="away">{{ label }}</p>' })
class Away {
  readonly label = 'Away';
}

export const routes: Routes = [
  { path: 'plain', component: FixtureRoute, data: { plain: true } },
  { path: 'rivinia', component: FixtureRoute },
  { path: 'away', component: Away },
];

@Component({
  selector: 'hardening-app',
  imports: [RouterLink, RouterOutlet],
  template: `
    <a id="plain" routerLink="/plain">Plain</a>
    <a id="rivinia" routerLink="/rivinia">Rivinia</a>
    <a id="away-link" routerLink="/away">Away</a>
    <button id="destroy" type="button" (click)="destroy()">Destroy</button>
    <router-outlet />
  `,
})
export class HardeningApp {
  private readonly app = inject(ApplicationRef);
  constructor() {
    const document = inject(DOCUMENT);
    this.app.whenStable().then(
      () => {
        document.documentElement.setAttribute('data-stable', 'true');
      },
      (error: unknown) => {
        document.documentElement.setAttribute('data-stability-error', String(error));
      },
    );
  }
  destroy() {
    this.app.destroy();
  }
}
