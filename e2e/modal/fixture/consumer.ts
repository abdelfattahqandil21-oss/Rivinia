import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { RiviniaModal } from '@rivinia/modal';
import type { ModalAction, ModalRef, ModalTemplateContext } from '@rivinia/modal';
import { RiviniaModalHostComponent } from '@rivinia/modal/ui';
import { RiviniaToast } from '@rivinia/toast';
import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';

@Component({
  selector: 'modal-consumer',
  imports: [RiviniaModalHostComponent, RiviniaToastViewportComponent],
  template: `
    <main [attr.dir]="rtl() ? 'rtl' : 'ltr'" [attr.data-rv-theme]="dark() ? 'dark' : 'light'">
      <section class="page">
        <p class="eyebrow">RIVINIA / COMPONENT LAB</p>
        <h1>Modal dialogs</h1>
        <p>Typed results, nested confirmation, notifications and native focus.</p>
        <div class="controls">
          <button type="button" (click)="open()">Open editor</button>
          <button type="button" (click)="openGuarded()">Open guarded editor</button>
          <button type="button" (click)="openStatic()">Open static dialog</button>
          <button type="button" (click)="openActions()">Open actions</button>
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
        <ng-template #plain><p>Consumer-owned content without a default footer.</p></ng-template>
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
        { title: 'Edit project', owner: this.owner },
      ),
    );
  }
  protected openGuarded(): void {
    this.observe(
      this.modal.openModal<string>(
        { kind: 'template', template: this.editor() },
        {
          title: 'Edit project',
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
        { title: 'Static dialog', closeOnEscape: false, owner: this.owner },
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
    this.toast.info({ title: 'Notification', message: 'The editor stays open.', duration: 0 });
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
