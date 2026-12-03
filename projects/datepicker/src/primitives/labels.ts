export interface PickerLabels {
  readonly open: string;
  readonly clear: string;
  readonly apply: string;
  readonly cancel: string;
  readonly today: string;
  readonly previous: string;
  readonly next: string;
  readonly month: string;
  readonly year: string;
  readonly hour: string;
  readonly minute: string;
  readonly second: string;
  readonly period: string;
  readonly invalid: string;
  readonly constraintInvalid?: string;
  readonly start: string;
  readonly end: string;
}
const en: PickerLabels = {
  open: 'Open picker',
  clear: 'Clear',
  apply: 'Apply',
  cancel: 'Cancel',
  today: 'Today',
  previous: 'Previous',
  next: 'Next',
  month: 'Choose month',
  year: 'Choose year',
  hour: 'Hour',
  minute: 'Minute',
  second: 'Second',
  period: 'AM or PM',
  invalid: 'Enter a valid value',
  start: 'Start date',
  end: 'End date',
};
const ar: PickerLabels = {
  open: 'فتح التقويم',
  clear: 'مسح',
  apply: 'تطبيق',
  cancel: 'إلغاء',
  today: 'اليوم',
  previous: 'السابق',
  next: 'التالي',
  month: 'اختيار الشهر',
  year: 'اختيار السنة',
  hour: 'الساعة',
  minute: 'الدقيقة',
  second: 'الثانية',
  period: 'صباحًا أو مساءً',
  invalid: 'أدخل قيمة صحيحة',
  start: 'من تاريخ',
  end: 'إلى تاريخ',
};
export function pickerLabels(locale: string, overrides: Partial<PickerLabels>): PickerLabels {
  return { ...(new Intl.Locale(locale).language === 'ar' ? ar : en), ...overrides };
}
export function localizeDigits(text: string, locale: string, numberingSystem: string): string {
  const f = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
  return text.replace(/\d/g, (d) => f.format(Number(d)));
}
