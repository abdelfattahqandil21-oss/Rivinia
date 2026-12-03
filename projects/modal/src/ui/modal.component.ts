import {
  Component,
  DestroyRef,
  ErrorHandler,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { RiviniaModal } from '@rivinia/modal';
import type {
  ModalInactive,
  ModalLoading,
  ModalMotion,
  ModalOpenOptions,
  ModalRef,
  ModalResult,
  ModalScroll,
  ModalSize,
  ModalTemplateContext,
} from '@rivinia/modal';
import { RiviniaModalHostComponent } from './modal-host.component';
import {
  RiviniaModalBodyDirective,
  RiviniaModalFooterDirective,
  RiviniaModalHeaderDirective,
} from './modal-slots';

/** Declarative, locally owned dialog. No application host or data mapping is required. */
@Component({
  selector: 'rv-modal',
  imports: [RiviniaModalHostComponent],
  providers: [RiviniaModal],
  template: `<ng-template #projected><ng-content /></ng-template><rv-modal-host />`,
  styles: ':host { display: contents; }',
})
export class RiviniaModalComponent {
  readonly open = model(false);
  readonly title = input('');
  readonly ariaLabel = input('');
  readonly size = input<ModalSize>('md');
  readonly scroll = input<ModalScroll>('body');
  readonly maximizable = input(false, { transform: booleanAttribute });
  readonly loading = input<ModalLoading>(false);
  readonly inactive = input<ModalInactive>('keep');
  readonly motion = input<ModalMotion>('css');
  readonly panelClass = input('');
  readonly options = input<ModalOpenOptions>({});
  readonly closed = output<ModalResult<unknown>>();
  private readonly service = inject(RiviniaModal);
  private readonly owner = inject(DestroyRef);
  private readonly errors = inject(ErrorHandler);
  private readonly projected = viewChild.required<TemplateRef<ModalTemplateContext>>('projected');
  private readonly header = contentChild(RiviniaModalHeaderDirective);
  private readonly footer = contentChild(RiviniaModalFooterDirective);
  private readonly body = contentChild(RiviniaModalBodyDirective);
  private readonly current = signal<ModalRef<unknown> | null>(null);
  private requesting = false;
  private readonly presentation = computed<ModalOpenOptions>(() => {
    const supplied = this.options();
    const header = this.header()?.template;
    const footer = this.footer()?.template;
    return {
      title: this.title(),
      ariaLabel: this.ariaLabel(),
      size: this.size(),
      scroll: this.scroll(),
      maximizable: this.maximizable(),
      loading: this.loading(),
      inactive: this.inactive(),
      motion: this.motion(),
      panelClass: this.panelClass(),
      ...supplied,
      owner: this.owner,
      ...(header === undefined ? {} : { header }),
      ...(footer === undefined ? {} : { footer }),
      // Read the current guard list at the time of each close, not during open.
      guards: [
        async (context) => {
          for (const guard of this.options().guards ?? []) {
            if (!(await guard(context))) return false;
          }
          return true;
        },
      ],
    };
  });
  constructor() {
    afterRenderEffect(() => {
      const desired = this.open();
      const current = this.current();
      if (desired && current === null) {
        untracked(() => {
          try {
            const ref = this.service.openModal(
              { kind: 'template', template: this.body()?.template ?? this.projected() },
              this.presentation,
            );
            this.current.set(ref);
            ref.result
              .then((result) => {
                if (this.owner.destroyed || this.current() !== ref) return;
                this.requesting = false;
                this.current.set(null);
                this.open.set(false);
                this.closed.emit(result);
              })
              .catch((error: unknown) => {
                this.errors.handleError(error);
              });
          } catch (error) {
            this.open.set(false);
            this.errors.handleError(error);
          }
        });
      } else if (!desired && current !== null && !this.requesting) {
        this.requesting = true;
        current
          .dismiss()
          .then((accepted) => {
            this.requesting = false;
            if (!accepted && !this.owner.destroyed && this.current() === current)
              this.open.set(true);
          })
          .catch((error: unknown) => {
            this.requesting = false;
            if (!this.owner.destroyed && this.current() === current) this.open.set(true);
            this.errors.handleError(error);
          });
      }
    });
  }
}
