import { Component, computed, signal } from '@angular/core';
import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';
import { RiviniaSelectComponent } from '@rivinia/select/ui';
import type {
  SelectAppearance,
  SelectLabelMode,
  SelectSize,
  SelectPanelDataStatus,
  SelectChipLayout,
  SelectOptionIndicator,
} from '@rivinia/select/ui';
import { RiviniaComboboxComponent } from '@rivinia/select/combobox';
import { RiviniaListboxComponent } from '@rivinia/select/list';
import { RiviniaTreeSelectComponent } from '@rivinia/select/tree';
import type { SelectTreeNode } from '@rivinia/select/tree';

@Component({
  selector: 'rv-showcase',
  imports: [
    RiviniaSelectComponent,
    RiviniaComboboxComponent,
    RiviniaListboxComponent,
    RiviniaTreeSelectComponent,
  ],
  templateUrl: './showcase.component.html',
})
export class ShowcaseComponent {
  readonly appearances: readonly SelectAppearance[] = ['outline', 'filled', 'underline', 'plain'];
  readonly labels: readonly SelectLabelMode[] = ['placeholder', 'external', 'floating', 'stacked'];
  readonly sizes: readonly SelectSize[] = ['small', 'medium', 'large'];
  readonly appearance = signal<SelectAppearance>('outline');
  readonly labelMode = signal<SelectLabelMode>('floating');
  readonly size = signal<SelectSize>('medium');
  readonly chips = signal<SelectChipLayout>('wrap');
  readonly indicator = signal<SelectOptionIndicator>('checkbox');
  readonly dark = signal(false);
  readonly rtl = signal(false);
  readonly narrow = signal(false);
  readonly rounded = signal(false);
  // rv-polish-02-brand
  readonly brand = signal('default');
  readonly brands = ['default', 'blue', 'amber', 'emerald', 'violet'] as const;
  readonly keyOf = (value: string): string => value;
  readonly cities: readonly RiviniaSelectOption<string, string>[] = [
    { key: 'cairo', value: 'cairo', label: 'Cairo' },
    { key: 'giza', value: 'giza', label: 'Giza' },
    { key: 'alex', value: 'alex', label: 'Alexandria' },
    { key: 'aswan', value: 'aswan', label: 'Aswan' },
    { key: 'luxor', value: 'luxor', label: 'Luxor' },
    { key: 'port', value: 'port', label: 'Port Said' },
    { key: 'disabled', value: 'disabled', label: 'Unavailable', disabled: true },
  ];
  readonly arabic = ['القاهرة', 'الجيزة', 'الإسكندرية', 'أسوان', 'الأقصر', 'بورسعيد', 'غير متاح'];
  readonly options = computed(() =>
    this.rtl()
      ? this.cities.map((option, i) => ({ ...option, label: this.arabic[i] ?? option.label }))
      : this.cities,
  );
  readonly title = computed(() => (this.rtl() ? 'المحافظة' : 'Governorate'));
  readonly placeholder = computed(() => (this.rtl() ? 'اختر محافظة' : 'Choose a governorate'));
  readonly single = signal<SelectValue<string>>('cairo');
  readonly multi = signal<SelectValue<string>>(['cairo', 'giza', 'alex', 'aswan', 'luxor']);
  readonly apply = signal<SelectValue<string>>(['giza']);
  readonly combo = signal<SelectValue<string>>('giza');
  readonly list = signal<SelectValue<string>>('cairo');
  readonly multiList = signal<SelectValue<string>>(['cairo', 'alex']);
  readonly tree = signal<readonly string[]>(['nasr']);
  readonly treeSingle = signal<readonly string[]>([]);
  readonly rich = signal<SelectValue<string>>('cairo');
  readonly query = signal('');
  readonly opened = signal(false);
  readonly dataStatus = signal<SelectPanelDataStatus>('ready');
  readonly statuses: readonly SelectPanelDataStatus[] = [
    'ready',
    'initial',
    'searching',
    'more',
    'error',
  ];
  readonly statusOptions = computed(() =>
    this.dataStatus() === 'initial' ? [] : this.options().slice(0, 3),
  );
  readonly large = Array.from({ length: 1000 }, (_, i) => {
    const value = String(i + 1);
    return { key: value, value, label: `Option ${value}` };
  });
  readonly nodes: readonly SelectTreeNode<string>[] = [
    {
      key: 'egypt',
      value: 'egypt',
      label: 'Egypt',
      children: [
        {
          key: 'cairo',
          value: 'cairo',
          label: 'Cairo',
          children: [
            { key: 'nasr', value: 'nasr', label: 'Nasr City' },
            { key: 'heliopolis', value: 'heliopolis', label: 'Heliopolis' },
          ],
        },
        {
          key: 'giza',
          value: 'giza',
          label: 'Giza',
          children: [
            { key: 'dokki', value: 'dokki', label: 'Dokki' },
            { key: 'haram', value: 'haram', label: 'Haram' },
          ],
        },
      ],
    },
  ];
  readonly count = (n: number): string => `${String(n)} selected`;
  display(value: SelectValue<string>): string {
    return value === null ? '—' : typeof value === 'string' ? value : value.join(', ') || '—';
  }
}
