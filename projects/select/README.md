# @rivinia/select

`2.0.0-alpha.2` alpha implementation candidate; not published. Alpha
readiness does not imply stable readiness.

## Entry points

| Import | Purpose |
| --- | --- |
| `@rivinia/select` | Keyed selection state and interaction session |
| `@rivinia/select/headless` | Controller, field binding and listbox directives |
| `@rivinia/select/list` | Inline listbox |
| `@rivinia/select/ui` | Floating Select |
| `@rivinia/select/combobox` | Editable single Combobox |
| `@rivinia/select/data` | Optional explicit remote search and pagination |
| `@rivinia/select/tree` | Non-cascading tree controller and floating Tree Select |

Example (candidate API, consumer build still required):

```ts
import { RiviniaSelectComponent } from '@rivinia/select/ui';
import type { SelectValue } from '@rivinia/select/headless';

const cities = [{ key: 1, value: 1, label: 'Cairo' }];
const cityKey = (value: number) => value;
let selected: SelectValue<number> = null;
```

```html
<rv-select controlId="shipping-city" label="City"
  [options]="cities" [keyOf]="cityKey" [(value)]="selected"
  searchMode="local" [clearable]="true" />
```

Supply unique stable IDs and stable key extraction. Single and multiple modes
are fixed for the lifetime of a field. Use `commitMode="apply"` for staged
selection in the floating Select. Use Angular's form binding instead of a second
value authority when a form owns the value. Options, query, active state and
committed values have separate lifetimes. Remote requests and persistence remain
explicit consumer concerns. The design and unresolved gates are in the
[implementation candidate](../../specs/select/implementation-candidate.md).


For searchable multi-select, use `chipLayout="summary"` to show a measured
overflow count or use the default wrapping layout. The option indicator is
configured independently with `optionIndicator`.

For remote data, bind the loader status to `dataStatus` and its cursor
availability to `hasMore`. Handle `loadMore` and `retry` in the consumer.
For fixed-height collections, supply the row height in CSS pixels through
`virtualRowHeight`. Leave it unset for variable-height option templates.

### Visible row target (S11)

Floating `rv-select` accepts `[visibleRows]="20"` (positive safe integer; null or invalid values retain the legacy cap). The list uses the actual measured height of its first N available nonvirtual options, including spacing; variable-height later rows may yield a different number in view. Virtual collections use `virtualRowHeight * N` plus list padding. This is a viewport target, not a fetch size. A shorter collection shrinks naturally. The available space above or below the origin caps the panel using Core's 8px viewport padding and 4px gap; Core chooses placement. An explicit `--rv-select-panel-max-height` still caps it. The option area scrolls independently; if space is too small for one row and the actions, the panel can scroll as a fallback. The search remains in the field. The default without the input is unchanged. This input is only on `/ui`, not Tree, Listbox or Combobox. Position-only layout shifts without resize/scroll retain the existing Core invalidation limitation. Review short viewport, variable templates, and touch on real devices before release.
