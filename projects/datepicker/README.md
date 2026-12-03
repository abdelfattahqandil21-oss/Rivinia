# @rivinia/datepicker

**Candidate — not release-ready until verification and consumer acceptance.**

A Gregorian civil date/time toolkit. Root and `/headless` expose framework-independent arithmetic, strict numeric codecs, constraints, month generation, draft and zone resolution. `/calendar`, `/date`, `/time`, `/datetime`, `/range` expose separate controls; `/ui` aggregates them; `/primitives` exposes shared presentation/binding primitives. Optional `@rivinia/datepicker/theme.css` is layered and consumer-overridable. No CDK, HTTP dependency, or implicit UTC conversion.

```ts
import { RiviniaDatepickerComponent } from '@rivinia/datepicker/date';
import { instantAdapter } from '@rivinia/datepicker';
```

```html
<rv-datepicker controlId="departure" label="Departure date"
  [(value)]="departure" format="dd/MM/yyyy" valueFormat="yyyy-MM-dd"
  locale="ar-EG" direction="rtl" numberingSystem="latn" clearable />
```

Default values: date `YYYY-MM-DD`; time `HH:mm:ss`; local datetime `YYYY-MM-DDTHH:mm:ss`; month `YYYY-MM`; year `YYYY`; range `{start: string|null, end: string|null}`; cleared control `null`. `format` affects display, `inputFormat` affects typing (defaults to display format), `valueFormat` affects string values; do not combine `valueFormat` with a custom `ValueAdapter<C,V>`. Numeric patterns: `yyyy`, `MM`, `dd`, `HH`, `hh`, `mm`, `ss`, `a` (requires `hh`), quoted literals. Strict fixed width, no `Date.parse`. Range input separates endpoints with ` – `. Numeric digit parsing accepts ASCII, Arabic-Indic and Eastern Arabic-Indic. `numberingSystem` controls display independently. Time display can omit seconds, while default values retain them; manual entry without seconds resets them to zero. Custom output formats omitting seconds are intentionally lossy. Default `timeZone` is UTC for Today and reference time, not the device's zone. Set an IANA zone explicitly; `referenceInstant` fixes the reference across SSR and hydration. Zone resolution uses bounded probes of the host ICU data, rejects invalid zone IDs, and defaults to `reject` for gaps/overlaps. `instantAdapter(zone, policy)` emits epoch milliseconds; `dateUtcAdapter()` is an explicit UTC-midnight date adapter. Civil dates never need a zone. Precision: whole seconds, supported Gregorian years 1–9999; zone conversion near year boundaries and exotic historical transitions require additional verification. Browser and server zone data can differ.

Controls require `controlId` (unique) and `label`. Supports model bindings, ControlValueAccessor and Signal Forms contract; verification fixture covers the forms styles. `inputMode="numeric"` opts into a mobile numeric keyboard; use a separator-free input format when punctuation is unavailable. `editable=false` prevents manual entry but retains panel selection. `readonly` blocks changes; `disabled` also blocks focus. Valid manual input commits on Enter/blur outside a panel; in an open panel it edits the draft. Invalid input is kept visible. Date/calendar default immediate; time, datetime, range default apply. Clear within an apply panel edits the draft until Apply; outside it commits null. Required validation does not prohibit explicit clearing. `cleared` emits only when a non-null value becomes null; `applied` and `cancelled` are separate. The Calendar panel supports day/month/year views, custom day templates, week start, outside days, fixed weeks, today; range supports single/dual month, presets, hover preview, bounds, open endpoints, interior disabled-date policy. Range length is inclusive. Constraints are civil objects or predicates, not backend formats. Month/year selection constrains period intersection with min/max; day predicates are not applied to entire months/years. Time wheel uses finite columns and native scroll snap, no infinite clones; numeric presentation is a native select, grid is finite buttons. Steps apply to absolute 24-hour fields. `layout` controls datetime side-by-side/stacked. Mobile sheet is a non-modal top-layer popover, selected at opening; popup uses Core position/visibility/dismissal. `panelClass`, layered CSS tokens and `--rv-datepicker-enter-name`/duration/easing support consumer keyframes, `motion="none"` disables library entrance animation. Header/footer projection hooks are additive. `labels` overrides English/Arabic labels. Day template content must not contain nested interactive elements.

Remaining scope: independent segmented editor, dual-input range presentation, infinite wheel, week numbers, arbitrary numbering-system input, dedicated month/year adapters, full panel template replacement, exit animation and View Transition, manual assistive-technology audit, and exhaustive mobile keyboard/device matrix. This candidate does not claim full production readiness. No automatic publication.

### Segmented input and wheel presentation

Numeric formats use a native text input with field selection, arrow and Tab navigation, optional auto-advance, and full-text paste. `segmented=false` restores unrestricted typing. Variable-width localized AM/PM and a different `inputFormat` use unrestricted typing to preserve their existing semantics. `showFormatHint` displays the format below the control; `placeholder` overrides the hint. Partial edits delay visual validation until Enter or blur; form validation remains active. Constraints still apply to completed input. `loopWheel=false` selects finite scrolling; the default uses three bounded copies for numeric columns, without looping AM/PM. Override `--rv-datepicker-wheel-row`, `--rv-datepicker-wheel-indicator`, `--rv-datepicker-segment-bg`, `--rv-datepicker-segment-text` and `--rv-datepicker-icon-size`. Pass `[pickerIcon]` or `[clearIcon]` a TemplateRef to replace defaults.

### Business validation and consumer-owned errors

`validateValue` receives the non-null public value after the selected codec/adapter. Return `null` to accept it or a `PickerValidationIssue` with a stable `code` and optional localized `message`. The callback must be synchronous and pure; signal reads are tracked. A reactive cutoff should be a consumer-owned signal, not a hidden library timer. Invalid candidates remain editable and cannot be committed or applied. A previously committed value is not silently replaced if the rule changes. Clear still follows the existing clearable/required policy. Built-in constraints remain responsible for admissible values. The calendar disables unavailable dates; a time column may still allow an intermediate invalid combination while the user adjusts another column. A cross-field validator gates the whole candidate, not every cell.

`errorMessage` overrides the display text; `errorTemplate` receives `PickerErrorContext` (`$implicit`, `message`, `code`); `showErrors=false` hides the internal message without bypassing validation. `invalid` remains presentation-only, so an external form error cannot prevent correcting a value. Use `disabled` to disable the whole picker (including an open panel), `readonly` for read-only display, and form-level validation for async/backend rules. Classic Forms retain `riviniaDatepicker: true` with additional `riviniaDatepickerIssue` detail. Signal Forms can also define their own schema validators.

```html
<rv-timepicker controlId="departure-time" label="Departure time" [(value)]="time" [validateValue]="bookingRule" [errorTemplate]="bookingError" />
<ng-template #bookingError let-message let-code="code">
  <span [attr.data-code]="code">{{ message }}</span>
</ng-template>
```

### Reactive availability boundaries

For past-date restrictions, pass a reactive `DateConstraints` object with `min: wallTime(zone, now()).date`, where `now` is a consumer-owned signal of epoch milliseconds and `zone` is the business IANA timezone. The boundary is inclusive. Use `disabled` inside the constraints for unavailable civil dates; use the top-level `disabled` input only for the whole control. Date and range pickers and inline calendar use `constraints`; datetime uses `dateConstraints` and `timeConstraints`. Time constraints validate complete times, not every intermediate wheel combination. Keep the reference clock current at the cadence needed by the business, including midnight. No hidden library timer is started. The backend must still validate the booking.

### Keyboard entry and full-field selection

Tab entry selects the first numeric segment and Shift+Tab entry selects the last. Tab and Shift+Tab navigate internal segments and exit at the boundaries. Pointer clicks select the segment under the caret. Programmatic focus preserves a native noncollapsed selection (including select-all); it does not promise the same selection as a keyboard entry. Full-field replacement, paste and explicit select-all remain available. Empty inputs do not acquire a mask merely by receiving focus.
