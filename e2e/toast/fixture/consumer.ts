import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RiviniaToast } from '@rivinia/toast';
import type { ToastAppearance, ToastLayout, ToastPosition, ToastSnapshot } from '@rivinia/toast';
import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';
import type { ToastTemplateContext, ToastTemplates } from '@rivinia/toast/ui';
import type { TemplateRef } from '@angular/core';

@Component({
  selector: 'toast-consumer',
  imports: [RiviniaToastViewportComponent],
  template: `
    <main [attr.dir]="rtl() ? 'rtl' : 'ltr'" [attr.data-rv-theme]="dark() ? 'dark' : 'light'">
      <div class="page">
        <p class="eyebrow">RIVINIA / COMPONENT LAB</p>
        <h1>Toast notifications</h1>
        <p class="subtitle">
          Test appearance, duration, actions, direction and native dialog coexistence.
        </p>
        <section class="controls" aria-label="Appearance controls">
          <button type="button" (click)="dark.set(!dark())">Toggle theme</button>
          <button type="button" (click)="rtl.set(!rtl())">Toggle direction</button>
          <button type="button" (click)="rich.set(!rich())">Rich colors</button>
          <button type="button" (click)="layout.set(layout() === 'list' ? 'stack' : 'list')">
            Toggle stack
          </button>
          @for (variant of appearances; track variant) {
            <button type="button" (click)="appearance.set(variant)">{{ variant }}</button>
          }
          @for (item of positions; track item) {
            <button
              type="button"
              [attr.aria-pressed]="position() === item"
              (click)="position.set(item)"
            >
              {{ item }}
            </button>
          }
        </section>
        <section class="controls" aria-label="Notification examples">
          <button type="button" (click)="toast.dismissAll()">Dismiss all</button>

          <button type="button" (click)="success()">Success</button>
          <button type="button" (click)="error()">Error with retry</button>
          <button type="button" (click)="warning()">Warning</button>
          <button type="button" (click)="info()">Info</button>
          <button type="button" (click)="loading()">Loading</button>
          <button type="button" (click)="finish()">Finish loading</button>
          <button type="button" (click)="short()">Short timer</button>
          <button type="button" (click)="repeat()">Repeat notification</button>
          <button type="button" (click)="promiseExample()">Promise notification</button>
          <button type="button" (click)="customBody()">Custom body notification</button>
          <button type="button" (click)="dialog.showModal()">Open dialog</button>
        </section>
        <p>
          Visible: <span data-testid="visible">{{ toast.active().length }}</span> · Queued:
          <span data-testid="queued">{{ toast.queued().length }}</span> · Retries:
          <span data-testid="retries">{{ retries() }}</span>
        </p>
        <dialog #dialog aria-label="Native modal fixture">
          <h2>Native dialog</h2>
          <p>Notifications remain visually above the modal; background controls remain inert.</p>
          <button type="button" (click)="info()">Notify from dialog</button>
          <button type="button" (click)="dialog.close()">Close dialog</button>
        </dialog>
        <ng-template #customBodyTemplate let-item
          ><strong>Custom body</strong>
          <div>{{ item.id }}</div></ng-template
        >
        <rv-toast-viewport
          [templatesFor]="resolveTemplates"
          [position]="position()"
          [richColors]="rich()"
          [appearance]="appearance()"
          [layout]="layout()"
        />
      </div>
    </main>
  `,
  styles: `
    :host {
      display: block;
    }
    main {
      min-height: 100vh;
      padding: 2rem 1rem;
      box-sizing: border-box;
      background: var(--rv-color-surface-raised, #f5f7fa);
      color: var(--rv-color-text, #182230);
      font:
        1rem/1.5 system-ui,
        sans-serif;
    }
    .page {
      max-width: 62rem;
      margin: auto;
    }
    .eyebrow {
      color: var(--rv-color-primary, #005fcc);
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.1em;
    }
    h1 {
      font-size: clamp(1.8rem, 5vw, 2.75rem);
      margin: 0.25rem 0;
    }
    .subtitle {
      color: var(--rv-color-text-muted, #526070);
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
      padding: 1rem;
      margin-block: 1rem;
      background: var(--rv-color-surface, white);
      border: 1px solid var(--rv-color-border, #d7dee8);
      border-radius: 0.75rem;
    }
    button {
      font: inherit;
      color: inherit;
      background: var(--rv-color-surface-hover, #eef2f7);
      border: 1px solid var(--rv-color-border, #d7dee8);
      padding: 0.5rem 0.875rem;
      border-radius: 0.5rem;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      background: var(--rv-color-primary, #005fcc);
      color: var(--rv-color-on-primary, white);
    }
    button:focus-visible {
      outline: 2px solid var(--rv-color-focus, #005fcc);
      outline-offset: 2px;
    }
    dialog {
      max-width: min(28rem, calc(100% - 3rem));
      background: var(--rv-color-surface, white);
      color: inherit;
      border: 1px solid var(--rv-color-border, #d7dee8);
      border-radius: 0.875rem;
      padding: 1.25rem;
    }
    dialog::backdrop {
      background: #0006;
    }
  `,
})
export class ToastConsumer {
  protected readonly toast = inject(RiviniaToast);
  protected readonly dark = signal(false);
  protected readonly rtl = signal(false);
  protected readonly rich = signal(false);
  protected readonly layout = signal<ToastLayout>('list');
  protected readonly appearance = signal<ToastAppearance | null>(null);
  protected readonly appearances: readonly ToastAppearance[] = [
    'default',
    'soft',
    'solid',
    'outline',
  ];
  protected readonly position = signal<ToastPosition>('bottom-end');
  protected readonly positions: readonly ToastPosition[] = [
    'top-start',
    'top-center',
    'top-end',
    'bottom-start',
    'bottom-center',
    'bottom-end',
  ];
  protected readonly retries = signal(0);
  private readonly savedMessage = computed(() =>
    this.rtl() ? 'تم حفظ جميع التعديلات بنجاح.' : 'Your changes have been saved successfully.',
  );
  private loadingId: number | null = null;
  private readonly customId = signal<number | null>(null);
  private readonly bodyTemplate =
    viewChild<TemplateRef<ToastTemplateContext>>('customBodyTemplate');
  protected readonly resolveTemplates = (item: ToastSnapshot): ToastTemplates | undefined => {
    const template = this.bodyTemplate();
    return item.id === this.customId() && template ? { content: template } : undefined;
  };
  protected customBody(): void {
    this.customId.set(this.toast.show({ kind: 'neutral', message: 'Custom body', duration: 5000 }));
  }
  protected success(): void {
    this.toast.success({ title: 'Changes saved', message: this.savedMessage, duration: 0 });
  }
  protected error(): void {
    this.toast.error({
      title: 'Unable to save',
      message: 'Check your connection and try again.',
      duration: 0,
      action: {
        label: 'Retry',
        onPress: () => {
          this.retries.update((n) => n + 1);
        },
      },
    });
  }
  protected warning(): void {
    this.toast.warning({
      title: 'Session expiring',
      message: 'Save your work before leaving.',
      duration: 0,
    });
  }
  protected info(): void {
    this.toast.info({ title: 'Update available', message: 'A new version is ready.', duration: 0 });
  }
  protected loading(): void {
    this.loadingId = this.toast.loading({
      title: 'Saving changes',
      message: 'Please wait.',
      dedupeKey: 'save',
    });
  }
  protected finish(): void {
    if (this.loadingId !== null)
      this.toast.update(this.loadingId, {
        kind: 'success',
        title: 'Saved',
        message: 'Operation completed.',
        duration: 0,
      });
  }
  protected repeat(): void {
    this.toast.info({ message: 'Repeated message', duration: 0, dedupeKey: 'repeat' });
  }
  protected async promiseExample(): Promise<void> {
    await this.toast.promise(Promise.resolve(42), {
      loading: 'Waiting',
      success: 'Promise completed',
      error: 'Promise failed',
    });
  }
  protected short(): void {
    this.toast.info({ message: 'Short notification', duration: 1500 });
  }
}
