import { Component, DestroyRef, inject, signal } from '@angular/core';
import { createRiviniaSelectData } from '@rivinia/select/data';
import type { SelectValue } from '@rivinia/select/headless';
import { RiviniaTreeSelectComponent } from '@rivinia/select/tree';
import type { SelectTreeNode } from '@rivinia/select/tree';
import { RiviniaSelectComponent } from '@rivinia/select/ui';

@Component({
  selector: 'e2e-select-review',
  imports: [RiviniaSelectComponent, RiviniaTreeSelectComponent],
  template: `
    <div class="fixture">
      <section class="fixture-section" data-testid="summary-review">
        <rv-select
          controlId="review-cities"
          label="Governorates"
          labelMode="external"
          appearance="filled"
          mode="multiple"
          chipLayout="summary"
          hint="Choose the governorates to include"
          [selectionCountLabel]="formatCount"
          optionIndicator="checkmark"
          searchMode="local"
          [clearable]="true"
          [options]="places"
          [keyOf]="keyOf"
          [(value)]="selected"
        />
      </section>
      <section class="fixture-section" data-testid="virtual-review">
        <rv-select
          controlId="review-virtual"
          label="Large collection"
          searchMode="local"
          [virtualRowHeight]="36"
          [options]="large"
          [keyOf]="keyOf"
        />
      </section>
      <section class="fixture-section" data-testid="tree-review">
        <rv-tree-select
          controlId="review-tree"
          label="Location"
          mode="multiple"
          [nodes]="nodes"
          [keyOf]="keyOf"
          [(value)]="treeValue"
        />
        <output>{{ treeValue().join(',') }}</output>
      </section>
      <section class="fixture-section" data-testid="loading-review">
        <rv-select
          controlId="review-remote"
          label="Remote cities"
          labelMode="stacked"
          searchMode="external"
          [options]="data.state().options"
          [keyOf]="keyOf"
          [dataStatus]="data.state().status"
          [hasMore]="data.state().nextCursor !== null"
          (openedChange)="$event && load('')"
          (queryChange)="load($event)"
          (loadMore)="more()"
          (retry)="retry()"
        />
      </section>
      <section class="fixture-section" data-testid="visible-rows-review">
        <label for="visible-rows-count">Visible rows</label>
        <select id="visible-rows-count" #rows (change)="visibleRows.set(+rows.value)">
          <option value="5">5</option>
          <option value="20">20</option>
          <option value="3">3</option>
        </select>
        <rv-select
          controlId="review-visible-rows"
          label="Visible rows collection"
          searchMode="local"
          mode="multiple"
          commitMode="apply"
          [visibleRows]="visibleRows()"
          [options]="visibleRowOptions"
          [keyOf]="keyOf"
        />
        <rv-select
          controlId="review-visible-virtual"
          label="Visible virtual collection"
          searchMode="local"
          [visibleRows]="visibleRows()"
          [virtualRowHeight]="36"
          [options]="large"
          [keyOf]="keyOf"
        />
      </section>
    </div>
  `,
})
export class SelectReviewFixtureComponent {
  readonly visibleRows = signal(5);
  readonly formatCount = (count: number): string => `${String(count)} selected`;
  readonly keyOf = (value: string): string => value;
  readonly places = ['Alexandria', 'Aswan', 'Cairo', 'Giza', 'Luxor', 'Port Said'].map((label) => ({
    label,
    key: label,
    value: label,
  }));
  readonly large = Array.from({ length: 1000 }, (_, index) => {
    const value = String(index + 1);
    return { key: value, label: `Option ${value}`, value };
  });
  readonly visibleRowOptions = this.large.slice(0, 40);
  readonly selected = signal<SelectValue<string>>(this.places.map(({ value }) => value));
  readonly treeValue = signal<readonly string[]>([]);
  readonly nodes: readonly SelectTreeNode<string>[] = [
    {
      key: 'Egypt',
      value: 'Egypt',
      label: 'Egypt',
      children: [
        {
          key: 'Cairo',
          value: 'Cairo',
          label: 'Cairo',
          children: [
            { key: 'Nasr City', value: 'Nasr City', label: 'Nasr City' },
            { key: 'Heliopolis', value: 'Heliopolis', label: 'Heliopolis' },
          ],
        },
        { key: 'Giza', value: 'Giza', label: 'Giza' },
      ],
    },
  ];
  private failed = false;
  readonly data = createRiviniaSelectData<string>(async ({ query, cursor }) => {
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    if (query === 'fail' && !this.failed) {
      this.failed = true;
      throw new Error('Temporary connection failure');
    }
    const options = cursor !== null ? this.places.slice(3) : this.places.slice(0, 3);
    return { options, nextCursor: cursor === null && query === '' ? 'next' : null };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.data.dispose();
    });
  }

  async load(query: string): Promise<void> {
    await this.data.search(query);
  }

  async more(): Promise<void> {
    await this.data.more();
  }

  async retry(): Promise<void> {
    const state = this.data.state();
    if (state.nextCursor === null) await this.load(state.query);
    else await this.more();
  }
}
