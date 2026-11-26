import { Directive, computed, inject, input } from '@angular/core';
import { RiviniaThemeController, isThemeMode, type ThemeMode } from './theme-controller';

@Directive({
  selector: 'button[rvThemeToggle]',
  standalone: true,
  host: { '(click)': 'advance()', '[attr.aria-label]': 'label()' },
})
export class RiviniaThemeToggleDirective {
  private readonly controller = inject(RiviniaThemeController);
  readonly modes = input<readonly ThemeMode[]>(['light', 'dark']);
  readonly label = input.required<string>();
  private readonly next = computed(() => {
    const modes = [...new Set(this.modes().filter(isThemeMode))];
    if (modes.length < 2) return undefined;
    return modes[(modes.indexOf(this.controller.mode()) + 1) % modes.length];
  });
  protected advance(): void {
    const mode = this.next();
    if (mode !== undefined) this.controller.setMode(mode);
  }
}
