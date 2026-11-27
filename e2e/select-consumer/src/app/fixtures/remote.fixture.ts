import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
import { RiviniaListboxComponent } from '@rivinia/select/list';
import { createRiviniaSelectData } from '@rivinia/select/data';

@Component({
  selector: 'e2e-remote-fixture',
  standalone: true,
  imports: [RiviniaListboxComponent],
  template: `
    <div class="fixture" data-testid="remote-fixture">
      <h2>Remote options · consumer-owned transport</h2>
      <p>
        The consumer owns the loader. Select emits query intent; the data adapter guards stale
        completion and merges pages.
      </p>
      <div class="fixture-section">
        <button type="button" data-testid="load-initial" (click)="loadInitial()">
          Load initial page
        </button>
        <rv-listbox
          controlId="e2e-remote-city"
          label="Remote city"
          [options]="options()"
          [keyOf]="keyOf"
          searchMode="external"
          searchLabel="Remote search"
          [pending]="pending()"
          loadingLabel="Loading remote options"
          emptyLabel="No remote options"
          noResultsLabel="No remote results"
          (queryChange)="search($event)"
        />
        <div class="fixture-grid">
          <button
            type="button"
            data-testid="load-more"
            [disabled]="state().nextCursor === null"
            (click)="loadMore()"
          >
            Load more
          </button>
          <button type="button" data-testid="cancel-remote" (click)="cancel()">
            Cancel remote work
          </button>
        </div>
        <div class="debug">
          <output data-testid="remote-status">status={{ state().status }}</output>
          <output data-testid="remote-count">loaded={{ options().length }}</output>
          <output data-testid="remote-query">query={{ state().query }}</output>
          <output data-testid="remote-total">total={{ state().total ?? 'unknown' }}</output>
          <output data-testid="slow-resolved">slow-resolved={{ slowResolved() }}</output>
        </div>
        @if (state().status === 'error') {
          <p role="alert">Remote request failed</p>
        }
      </div>
    </div>
  `,
})
export class RemoteFixtureComponent {
  readonly keyOf = (value: string): string => value;
  readonly slowResolved = signal(false);
  private readonly data = createRiviniaSelectData<string>(async ({ query, cursor }) => {
    const delay = query === 'slow' ? 350 : query === 'fast' ? 35 : query === 'error' ? 35 : 70;
    await new Promise<void>((resolve) => setTimeout(resolve, delay));

    if (query === 'slow') this.slowResolved.set(true);
    if (query === 'error') throw new Error('Consumer fixture request failed');

    if (cursor !== null) {
      return {
        options: [{ key: 'beta', value: 'beta', label: 'Beta page 2' }],
        nextCursor: null,
        total: 2,
      };
    }

    if (query === 'slow') {
      return {
        options: [{ key: 'slow', value: 'slow', label: 'Slow stale result' }],
        nextCursor: null,
        total: 1,
      };
    }

    if (query === 'fast') {
      return {
        options: [{ key: 'fast', value: 'fast', label: 'Fast current result' }],
        nextCursor: null,
        total: 1,
      };
    }

    return {
      options: [{ key: 'alpha', value: 'alpha', label: 'Alpha page 1' }],
      nextCursor: 'page-2',
      total: 2,
    };
  });

  private readonly destroyRef = inject(DestroyRef);
  private readonly errorHandler = inject(ErrorHandler);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.data.dispose();
    });
  }

  readonly state = this.data.state;
  readonly options = computed(() => this.state().options);
  readonly pending = computed(() => ['initial', 'searching', 'more'].includes(this.state().status));

  private async runRequest(operation: () => Promise<unknown>): Promise<void> {
    try {
      await operation();
    } catch (error) {
      this.errorHandler.handleError(error);
    }
  }

  loadInitial(): Promise<void> {
    return this.runRequest(() => this.data.search(''));
  }

  search(query: string): Promise<void> {
    return this.runRequest(() => this.data.search(query));
  }

  loadMore(): Promise<void> {
    return this.runRequest(() => this.data.more());
  }

  cancel(): void {
    this.data.cancel();
  }
}
