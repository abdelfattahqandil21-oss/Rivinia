import { Component, ErrorHandler, signal } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { tableColumn } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';

interface Row {
  readonly id: number;
  readonly label: string;
}

@Component({
  selector: 'table-consumer',
  template: `{{ table.snapshot().rows[0]?.row?.label }}`,
})
class HeadlessConsumer {
  protected readonly table = createTable({
    rows: signal<readonly Row[]>([{ id: 0, label: 'Cairo' }]),
    columns: signal([tableColumn<Row>().accessor('label', { header: 'Label' })]),
    rowKey: signal<'id'>('id'),
  });
}

bootstrapApplication(HeadlessConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
