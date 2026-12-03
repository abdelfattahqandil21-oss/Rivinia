import {
  Directive,
  booleanAttribute,
  computed,
  effect,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import type { ControlValueAccessor, ValidationErrors, Validator } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { formatCivil, ISO_FORMATS, parseCivil, wallTime } from '@rivinia/datepicker';
import type { CivilValue, ValueAdapter, ValueKind } from '@rivinia/datepicker';
import { localizeDigits, pickerLabels } from './labels';
import type { PickerLabels } from './labels';
/** Machine-readable issue. Messages are consumer-localized when provided. */
export interface PickerValidationIssue {
  readonly code: string;
  readonly message?: string;
}
export type PickerValidator<V> = (value: V) => PickerValidationIssue | null;
export interface PickerErrorContext {
  readonly $implicit: string;
  readonly message: string;
  readonly code: string;
}
export type CommitMode = 'immediate' | 'apply';
export type PickerPresentation = 'popup' | 'sheet';
/** The adapter is the only external/civil value boundary. A string codec is the default. */
@Directive()
export abstract class PickerBase<C, V>
  implements ControlValueAccessor, Validator, FormValueControl<V | null>
{
  readonly value = model<V | null>(null);
  readonly adapter = input<ValueAdapter<C, V> | null>(null);
  readonly format = input('');
  readonly inputFormat = input('');
  readonly valueFormat = input('');
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly inputMode = input<'text' | 'numeric'>('text');
  readonly locale = input('en-US');
  readonly direction = input<'ltr' | 'rtl'>('ltr');
  readonly numberingSystem = input('latn');
  readonly labels = input<Partial<PickerLabels>>({});
  readonly words = computed(() => pickerLabels(this.locale(), this.labels()));
  readonly timeZone = input('UTC');
  readonly referenceInstant = input<number | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly clearable = input(false, { transform: booleanAttribute });
  readonly editable = input(true, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly touched = input(false, { transform: booleanAttribute });
  readonly dirty = input(false, { transform: booleanAttribute });
  readonly pending = input(false, { transform: booleanAttribute });
  readonly commitMode = input<CommitMode>('immediate');
  readonly closeOnSelect = input(true, { transform: booleanAttribute });
  readonly mobilePresentation = input<PickerPresentation>('popup');
  readonly segmented = input(true, { transform: booleanAttribute });
  readonly showFormatHint = input(false, { transform: booleanAttribute });
  readonly autoAdvance = input(true, { transform: booleanAttribute });
  readonly validateValue = input<PickerValidator<V> | null>(null);
  readonly errorMessage = input<string | null>(null);
  readonly errorTemplate = input<TemplateRef<PickerErrorContext> | null>(null);
  readonly showErrors = input(true, { transform: booleanAttribute });
  readonly pickerIcon = input<TemplateRef<unknown> | null>(null);
  readonly clearIcon = input<TemplateRef<unknown> | null>(null);
  readonly panelClass = input('');
  readonly motion = input<'css' | 'none'>('css');
  readonly applied = output<V | null>();
  readonly cancelled = output();
  readonly cleared = output();
  readonly touch = output();
  readonly opened = signal(false);
  readonly draft = signal<C | null>(null);
  readonly overrideText = signal<string | null>(null);
  readonly formDisabled = signal(false);
  readonly blocked = computed(() => this.disabled() || this.formDisabled() || this.readonly());
  private readonly formValue = signal<V | null>(null);
  private readonly formsMode = signal(false);
  readonly committed = computed(() => (this.formsMode() ? this.formValue() : this.value()));
  readonly committedCivil = computed(() => this.decode(this.committed()));
  readonly current = computed(() => (this.opened() ? this.draft() : this.committedCivil()));
  readonly text = computed(() => this.overrideText() ?? this.display(this.current()));
  readonly today = computed(() => wallTime(this.timeZone(), this.referenceInstant() ?? Date.now()));
  readonly validationIssue = computed<PickerValidationIssue | null>(() => {
    try {
      const text = this.overrideText();
      if (text !== null) {
        if (!text.trim())
          return this.required()
            ? { code: 'required' }
            : this.clearable()
              ? null
              : { code: 'invalid' };
        const parsed = this.parseSafely(text);
        return parsed === null ? { code: 'invalid' } : this.candidateIssue(parsed);
      }
      const current = this.current();
      if (current === null)
        return this.required()
          ? { code: 'required' }
          : this.committed() !== null && !this.opened()
            ? { code: 'invalid' }
            : null;
      return this.candidateIssue(current);
    } catch {
      return { code: 'invalid' };
    }
  });
  readonly textRejected = computed(
    () => this.overrideText() !== null && this.validationIssue()?.code === 'constraints',
  );
  readonly valid = computed(() => this.validationIssue() === null);
  readonly errorContext = computed<PickerErrorContext>(() => {
    const issue = this.validationIssue();
    const words = this.words();
    const arabic = new Intl.Locale(this.locale()).language === 'ar';
    const fallback =
      issue?.code === 'constraints'
        ? (words.constraintInvalid ??
          (arabic ? 'القيمة خارج القيود المسموح بها' : 'Value is outside the allowed constraints'))
        : issue?.code === 'required'
          ? arabic
            ? 'هذه القيمة مطلوبة'
            : 'A value is required'
          : words.invalid;
    const message = this.errorMessage() ?? issue?.message ?? fallback;
    return { $implicit: message, message, code: issue?.code ?? 'external' };
  });
  readonly canApply = computed(
    () =>
      this.valid() ||
      (this.clearable() &&
        this.draft() === null &&
        (this.overrideText() === null || !this.overrideText()?.trim())),
  );
  private change: (value: V | null) => void = () => undefined;
  private touchedCallback: () => void = () => undefined;
  private validatorChange: () => void = () => undefined;
  constructor() {
    effect(() => {
      const value = this.committedCivil();
      untracked(() => {
        this.draft.set(value);
        this.overrideText.set(null);
      });
    });
    effect(() => {
      this.validationIssue();
      untracked(() => {
        this.validatorChange();
      });
    });
  }
  protected abstract decodeDefault(value: V): C | null;
  protected abstract encodeDefault(value: C): V;
  protected abstract parseText(value: string): C | null;
  protected abstract formatText(value: C): string;
  abstract allowed(value: C): boolean;
  private decode(value: V | null): C | null {
    if (value === null) return null;
    try {
      const adapter = this.adapter();
      if (adapter && this.valueFormat())
        throw new RangeError('Choose adapter or valueFormat, not both');
      return adapter ? adapter.parse(value) : this.decodeDefault(value);
    } catch {
      return null;
    }
  }
  private encode(value: C): V {
    const adapter = this.adapter();
    if (adapter && this.valueFormat())
      throw new RangeError('Choose adapter or valueFormat, not both');
    return adapter ? adapter.serialize(value) : this.encodeDefault(value);
  }
  private candidateIssue(value: C): PickerValidationIssue | null {
    let encoded: V;
    try {
      if (!this.allowed(value)) return { code: 'constraints' };
      encoded = this.encode(value);
    } catch {
      return { code: 'constraints' };
    }
    try {
      return this.validateValue()?.(encoded) ?? null;
    } catch {
      return { code: 'validator-error' };
    }
  }
  private display(value: C | null): string {
    if (value === null) return '';
    try {
      return localizeDigits(this.formatText(value), this.locale(), this.numberingSystem());
    } catch {
      return '';
    }
  }
  writeValue(value: V | null): void {
    this.formsMode.set(true);
    this.formValue.set(value ?? null);
  }
  registerOnChange(fn: (value: V | null) => void): void {
    this.change = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.touchedCallback = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }
  registerOnValidatorChange(fn: () => void): void {
    this.validatorChange = fn;
  }
  validate(): ValidationErrors | null {
    const issue = this.validationIssue();
    return issue === null ? null : { riviniaDatepicker: true, riviniaDatepickerIssue: issue };
  }
  markTouched(): void {
    this.touchedCallback();
    this.touch.emit();
  }
  begin(): void {
    if (this.blocked()) return;
    const edited = this.overrideText();
    this.draft.set(
      edited === null ? this.committedCivil() : (this.parseSafely(edited) ?? this.committedCivil()),
    );
    this.opened.set(true);
  }
  end(): void {
    this.opened.set(false);
    this.draft.set(this.committedCivil());
    this.overrideText.set(null);
    this.cancelled.emit();
    this.markTouched();
  }
  private parseSafely(text: string): C | null {
    try {
      return this.parseText(text);
    } catch {
      return null;
    }
  }
  edit(text: string): void {
    if (this.blocked() || !this.editable()) return;
    this.overrideText.set(text);
    const next = this.parseSafely(text);
    if (this.opened()) this.draft.set(next);
  }
  /** Valid text commits on Enter or blur outside a panel. Invalid text remains visible. */
  commitText(): void {
    if (this.blocked() || this.opened() || this.overrideText() === null) return;
    const text = this.overrideText() ?? '';
    if (!text.trim()) {
      if (this.clearable()) this.publish(null);
      return;
    }
    const next = this.parseSafely(text);
    if (next !== null && this.candidateIssue(next) === null) this.publish(next);
  }
  pick(next: C, complete = true): void {
    if (this.blocked()) return;
    this.draft.set(next);
    this.overrideText.set(null);
    if (this.commitMode() === 'immediate' && complete && this.candidateIssue(next) === null) {
      this.publish(next);
      if (this.closeOnSelect()) this.opened.set(false);
    }
  }
  clear(): void {
    if (this.blocked() || !this.clearable()) return;
    this.draft.set(null);
    this.overrideText.set(null);
    if (this.opened() && this.commitMode() === 'apply') return;
    this.publish(null);
  }
  apply(): void {
    if (this.blocked() || !this.canApply()) return;
    const next = this.draft();
    if (next === null && !this.clearable()) return;
    if (next !== null && this.candidateIssue(next) !== null) return;
    this.publish(next);
    this.opened.set(false);
    this.applied.emit(this.committed());
    this.markTouched();
  }
  private publish(next: C | null): void {
    const value = next === null ? null : this.encode(next);
    const before = this.committed();
    const beforeCivil = this.committedCivil();
    const equal =
      next === null
        ? before === null
        : beforeCivil !== null && JSON.stringify(beforeCivil) === JSON.stringify(next);
    if (!equal) {
      if (this.formsMode()) {
        this.formValue.set(value);
        this.change(value);
      } else this.value.set(value);
      if (next === null) this.cleared.emit();
    }
    this.overrideText.set(null);
    this.draft.set(next);
  }
}
@Directive()
export abstract class CivilPicker<C extends CivilValue, V = string> extends PickerBase<C, V> {
  abstract kind(): ValueKind;
  protected parseText(value: string): C | null {
    return parseCivil(
      this.kind(),
      this.normalizePeriod(value),
      this.inputFormat() || this.displayPattern(),
    ) as C | null;
  }
  protected formatText(value: C): string {
    const text = formatCivil(this.kind(), value, this.displayPattern());
    return text.replace(/\b(AM|PM)\b/g, (p) => this.period(p === 'PM' ? 12 : 0));
  }
  private period(hour: number): string {
    return (
      new Intl.DateTimeFormat(this.locale(), { timeZone: 'UTC', hour: 'numeric', hour12: true })
        .formatToParts(Date.UTC(2024, 0, 1, hour))
        .find((p) => p.type === 'dayPeriod')?.value ?? (hour === 0 ? 'AM' : 'PM')
    );
  }
  private normalizePeriod(text: string): string {
    if (!(this.inputFormat() || this.displayPattern()).includes('a')) return text;
    return text.replace(this.period(0), 'AM').replace(this.period(12), 'PM');
  }
  displayPattern(): string {
    return this.format() || ISO_FORMATS[this.kind()];
  }
  protected decodeDefault(value: V): C | null {
    return typeof value === 'string'
      ? (parseCivil(this.kind(), value, this.valueFormat() || ISO_FORMATS[this.kind()]) as C | null)
      : null;
  }
  protected encodeDefault(value: C): V {
    return formatCivil(this.kind(), value, this.valueFormat() || ISO_FORMATS[this.kind()]) as V;
  }
}
