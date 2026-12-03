import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { RiviniaModal } from '@rivinia/modal';
import type {
  ModalAction,
  ModalControls,
  ModalInactive,
  ModalLoading,
  ModalRef,
  ModalTemplateContext,
} from '@rivinia/modal';
import {
  RiviniaModalHostComponent,
  RiviniaModalComponent,
  RiviniaModalHeaderDirective,
  RiviniaModalBodyDirective,
  RiviniaModalFooterDirective,
} from '@rivinia/modal/ui';
import { RiviniaToast } from '@rivinia/toast';
import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';

@Component({
  selector: 'modal-consumer',
  imports: [
    RiviniaModalHostComponent,
    RiviniaToastViewportComponent,
    RiviniaModalComponent,
    RiviniaModalHeaderDirective,
    RiviniaModalBodyDirective,
    RiviniaModalFooterDirective,
  ],
  template: `
    <main [attr.dir]="rtl() ? 'rtl' : 'ltr'" [attr.data-rv-theme]="dark() ? 'dark' : 'light'">
      <section class="page">
        <p class="eyebrow">RIVINIA / COMPONENT LAB</p>
        <h1>Modal dialogs</h1>
        <p>Typed results, nested confirmation, notifications and native focus.</p>
        <div class="controls">
          <button type="button" (click)="open()">Open editor</button>
          <button type="button" (click)="openGuarded()">Open guarded editor</button>
          <button type="button" (click)="openGuarded('hide')">Open hidden parent</button>
          <button type="button" (click)="openGuarded('dim')">Open dimmed parent</button>
          <button type="button" (click)="openLoading()">Open loading lab</button>
          <button type="button" (click)="openDefaultLoading()">Open default backdrop loader</button>
          <button type="button" (click)="openStatic()">Open static dialog</button>
          <button type="button" (click)="openActions()">Open actions</button>
          <button type="button" (click)="openEnterprise()">Open enterprise</button>
          <button type="button" (click)="openFailed()">Open failed import</button>
          <button type="button" (click)="declarative.set(true)">Open declarative</button>
          <button type="button" (click)="rtl.set(!rtl())">Toggle direction</button>
          <button type="button" (click)="dark.set(!dark())">Toggle theme</button>
        </div>
        <p>
          Result: <output data-testid="result">{{ result() }}</output>
        </p>
        <p>
          Actions: <output data-testid="actions">{{ performed() }}</output>
        </p>
        <ng-template #editor
          ><label>Project name <input #name value="Rivinia" /></label>
          <p>Changes remain local until confirmed.</p>
          <button type="button" (click)="notify()">Notify</button
          ><button type="button" (click)="save(name.value)">Save changes</button
          ><button type="button" (click)="cancel()">Cancel editor</button></ng-template
        >
        <ng-template #confirmation
          ><p>Discard unsaved changes?</p>
          <button type="button" (click)="resolveChild(true)">Discard changes</button
          ><button type="button" (click)="resolveChild(false)">Keep editing</button></ng-template
        >
        <ng-template #loadingControls>
          <p>Waiting for consumer data</p>
          <button type="button" (click)="loadingMode.set(false)">Finish loading</button>
        </ng-template>
        <ng-template #loadingBody>
          <label>Persistent draft <input value="original" /></label>
          <button type="button" (click)="loadingMode.set('overlay')">Cover body</button>
          <button type="button" (click)="loadingMode.set('skeleton')">Show skeleton</button>
          <button type="button" (click)="loadingMode.set('spinner')">Show spinner</button>
          <button type="button" (click)="loadingMode.set('backdrop')">Show backdrop</button>
          <button type="button" (click)="loadingMode.set('custom')">Show custom loader</button>
          <button type="button" (click)="notify()">Notify during lab</button>
        </ng-template>
        <ng-template #plain><p>Consumer-owned content without a default footer.</p></ng-template>
        <ng-template #enterpriseFooter let-modal>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">
            <button type="button" (click)="closeControls(modal)">Cancel registration</button>
            <button type="submit" form="enterprise-form">Send registration</button>
          </div>
        </ng-template>
        <rv-modal [(open)]="declarative" title="Declarative dialog" size="sm">
          <ng-template rvModalHeader><h2>Custom header</h2></ng-template>
          <ng-template rvModalBody
            ><label>Draft <input value="original" /></label
          ></ng-template>
          <ng-template rvModalFooter let-modal
            ><button type="button" (click)="closeControls(modal)">
              Custom cancel
            </button></ng-template
          >
        </rv-modal>
        <button type="button" (click)="notify()">Notify outside</button>
        <rv-modal-host />
        <rv-toast-viewport />
      </section>
    </main>
  `,
  styles: `
    main {
      min-height: 100vh;
      box-sizing: border-box;
      padding: 2rem 1rem;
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
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.1em;
    }
    h1 {
      font-size: clamp(1.8rem, 5vw, 2.75rem);
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
    }
    button,
    input {
      font: inherit;
      color: inherit;
      background: var(--rv-color-surface, #fff);
      border: 1px solid var(--rv-color-border, #d7dee8);
      padding: 0.5rem 0.875rem;
      border-radius: 0.5rem;
      margin: 0.125rem;
    }
    button {
      cursor: pointer;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--rv-color-focus, #005fcc);
      outline-offset: 2px;
    }
    label {
      display: grid;
      gap: 0.5rem;
    }
  `,
})
export class ModalConsumer {
  private readonly modal = inject(RiviniaModal);
  private readonly toast = inject(RiviniaToast);
  private readonly owner = inject(DestroyRef);
  private readonly editor = viewChild.required<TemplateRef<ModalTemplateContext>>('editor');
  private readonly confirmation =
    viewChild.required<TemplateRef<ModalTemplateContext>>('confirmation');
  private readonly plain = viewChild.required<TemplateRef<ModalTemplateContext>>('plain');
  private readonly enterpriseFooter =
    viewChild.required<TemplateRef<ModalTemplateContext>>('enterpriseFooter');
  private readonly loadingControls =
    viewChild.required<TemplateRef<ModalTemplateContext>>('loadingControls');
  private readonly loadingBody =
    viewChild.required<TemplateRef<ModalTemplateContext>>('loadingBody');
  protected readonly loadingMode = signal<ModalLoading>('backdrop');
  protected openLoading(): void {
    this.loadingMode.set('backdrop');
    this.modal.open(this.loadingBody(), {
      owner: this.owner,
      title: 'Loading lab',
      size: 'lg',
      loading: this.loadingMode,
      loadingTemplate: this.loadingControls(),
      maximizable: true,
      motion: 'view-transition',
      panelClass: 'motion-lab',
    });
  }
  protected openDefaultLoading(): void {
    this.modal.open(this.plain(), {
      owner: this.owner,
      title: 'Default preload',
      loading: 'backdrop',
      motion: 'none',
    });
  }
  protected readonly declarative = signal(false);
  protected readonly rtl = signal(false);
  protected readonly dark = signal(false);
  protected readonly result = signal('none');
  protected readonly performed = signal(0);
  private readonly actions = signal<readonly ModalAction[]>([
    {
      id: 'first',
      label: 'Export report',
      onPress: () => {
        this.performed.update((n) => n + 1);
      },
    },
    {
      id: 'second',
      label: 'Archive report',
      appearance: 'danger',
      onPress: () => {
        this.performed.update((n) => n + 1);
      },
    },
  ]);
  private current: ModalRef<string> | undefined;
  private child: ModalRef<boolean> | undefined;
  protected open(): void {
    this.observe(
      this.modal.openModal<string>(
        { kind: 'template', template: this.editor() },
        {
          title: 'Edit project',
          description: 'Edit the project details.',
          maximizable: true,
          owner: this.owner,
        },
      ),
    );
  }
  protected openGuarded(inactive: ModalInactive = 'keep'): void {
    this.observe(
      this.modal.openModal<string>(
        { kind: 'template', template: this.editor() },
        {
          title: 'Edit project',
          inactive,
          owner: this.owner,
          guards: [
            async ({ id, intent }) => {
              if (intent === 'confirmed') return true;
              const child = this.modal.openModal<boolean>(
                { kind: 'template', template: this.confirmation() },
                { parentId: id, title: 'Confirm discard', size: 'sm', owner: this.owner },
              );
              this.child = child;
              const result = await child.result;
              return result.status === 'confirmed' && result.value;
            },
          ],
        },
      ),
    );
  }
  protected openStatic(): void {
    this.observe(
      this.modal.openModal<string>(
        { kind: 'template', template: this.plain() },
        { title: 'Static dialog', height: 'auto', closeOnEscape: false, owner: this.owner },
      ),
    );
  }
  protected openActions(): void {
    this.observe(
      this.modal.openModal<string>(
        { kind: 'template', template: this.plain() },
        { title: 'Report actions', actions: this.actions, owner: this.owner },
      ),
    );
  }
  protected openEnterprise(): void {
    this.observe(
      this.modal.openLazy<string>(
        async () => {
          await new Promise<void>((resolve) => setTimeout(resolve, 1200));
          return (await import('./enterprise')).EnterpriseCase;
        },
        {
          title: 'Enterprise registration',
          size: '7xl',
          height: '85dvh',
          maximizable: true,
          footer: this.enterpriseFooter(),
          owner: this.owner,
          inactive: 'hide',
        },
      ),
    );
  }
  protected openFailed(): void {
    this.observe(
      this.modal.openLazy<string>(() => Promise.reject(new Error('fixture failure')), {
        title: 'Failed import',
        owner: this.owner,
      }),
    );
  }
  protected closeControls(controls: ModalControls): void {
    controls.cancel('button').catch(() => {
      this.result.set('error');
    });
  }
  private observe(ref: ModalRef<string>): void {
    this.current = ref;
    ref.result.then(
      (result) => {
        this.result.set(result.status === 'confirmed' ? result.value : result.status);
      },
      () => {
        this.result.set('error');
      },
    );
  }
  protected notify(): void {
    this.toast.info({
      title: 'Notification',
      message: 'The editor stays open.',
      duration: 0,
      action: {
        label: 'Retry global',
        dismissAfterPress: false,
        onPress: () => {
          this.performed.update((n) => n + 1);
        },
      },
    });
  }
  protected save(name: string): void {
    this.current?.confirm(name).catch(() => {
      this.result.set('error');
    });
  }
  protected cancel(): void {
    this.current?.cancel('button').catch(() => {
      this.result.set('error');
    });
  }
  protected resolveChild(value: boolean): void {
    this.child?.confirm(value).catch(() => {
      this.result.set('error');
    });
  }
}
