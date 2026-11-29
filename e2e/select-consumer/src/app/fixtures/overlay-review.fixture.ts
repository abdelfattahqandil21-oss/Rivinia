import { Component, DestroyRef, inject, signal } from '@angular/core';
import { raiseManualPopover, registerDocumentOverlay } from '@rivinia/core';
import type { DocumentOverlayHandle, OwnershipId } from '@rivinia/core';
import { RiviniaSelectComponent } from '@rivinia/select/ui';

@Component({
  selector: 'e2e-overlay-review',
  imports: [RiviniaSelectComponent],
  template: `
    <div class="fixture">
      <button type="button" (click)="openDialog(dialog)">Open dialog</button>
      <dialog #dialog aria-label="Overlay integration" (close)="dispose()">
        <div class="dialog-content">
          <button type="button" (click)="openSiblings(first, second)">Open A then B</button>
          <button type="button" (click)="openSiblings(second, first)">Open B then A</button>
          <rv-select
            controlId="nested-overlay-city"
            label="Nested city"
            searchMode="local"
            [options]="options"
            [keyOf]="keyOf"
            [parentOverlay]="parent()"
          />
          <div class="outside-surface" data-testid="dialog-surface">Dialog surface</div>
          <div
            #first
            popover="manual"
            class="sibling first"
            aria-label="Menu A"
            data-testid="overlay-a"
          >
            <button type="button" (mousedown)="$event.preventDefault()">Menu A action</button>
          </div>
          <div
            #second
            popover="manual"
            class="sibling second"
            aria-label="Menu B"
            data-testid="overlay-b"
          >
            <button type="button" (mousedown)="$event.preventDefault()">Menu B action</button>
          </div>
        </div>
      </dialog>
    </div>
  `,
  styles: `
    dialog {
      inline-size: min(28rem, calc(100vw - 2rem));
    }
    .dialog-content {
      display: grid;
      gap: 1rem;
    }
    .outside-surface {
      min-block-size: 5rem;
    }
    .sibling {
      position: fixed;
      inset: auto;
      inset-block-start: 1rem;
      margin: 0;
    }
    .first {
      inset-inline-start: 1rem;
    }
    .second {
      inset-inline-end: 1rem;
    }
  `,
})
export class OverlayReviewFixtureComponent {
  readonly parent = signal<OwnershipId | null>(null);
  readonly options = [{ key: 'cairo', value: 'cairo', label: 'Cairo' }];
  readonly keyOf = (value: string): string => value;
  private modal: DocumentOverlayHandle | undefined;
  private menus = new Map<HTMLElement, DocumentOverlayHandle>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.dispose();
    });
  }

  openDialog(dialog: HTMLDialogElement): void {
    dialog.showModal();
    this.modal = registerDocumentOverlay({
      panel: dialog,
      parentId: null,
      nativeDialog: true,
      kind: 'modal',
      dismissOnEscape: true,
      dismissOnOutside: false,
      onDismiss: () => {
        dialog.close();
        this.dispose();
      },
    });
    this.parent.set(this.modal.id);
  }

  openSiblings(first: HTMLElement, second: HTMLElement): void {
    for (const panel of [first, second]) {
      if (this.menus.has(panel)) continue;
      raiseManualPopover(panel);
      const handle = registerDocumentOverlay({
        panel,
        parentId: this.parent(),
        kind: 'interactive',
        dismissOnEscape: true,
        dismissOnOutside: true,
        onDismiss: () => {
          panel.hidePopover();
          this.menus.get(panel)?.dispose();
          this.menus.delete(panel);
        },
      });
      this.menus.set(panel, handle);
    }
  }

  dispose(): void {
    for (const [panel, handle] of this.menus) {
      if (panel.matches(':popover-open')) panel.hidePopover();
      handle.dispose();
    }
    this.menus.clear();
    this.modal?.dispose();
    this.modal = undefined;
    this.parent.set(null);
  }
}
