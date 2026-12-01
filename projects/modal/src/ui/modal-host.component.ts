import { Component, DestroyRef, inject } from '@angular/core';
import { RiviniaModal } from '@rivinia/modal';
import { ModalPanelComponent } from './modal-panel.component';
@Component({
  selector: 'rv-modal-host',
  imports: [ModalPanelComponent],
  template: `@for (entry of modal.entries(); track entry.id) {
    <rv-modal-panel [entry]="entry" />
  }`,
})
export class RiviniaModalHostComponent {
  protected readonly modal = inject(RiviniaModal);
  constructor() {
    inject(DestroyRef).onDestroy(this.modal.connectHost());
  }
}
