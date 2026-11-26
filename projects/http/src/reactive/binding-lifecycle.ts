import { signal, type WritableSignal } from '@angular/core';
import type { OperationBinding, OperationBindingState } from './operation-binding.types';

export interface BindingResources {
  readonly state: WritableSignal<OperationBindingState>;
  readonly binding: OperationBinding;
  disconnect: (() => void) | undefined;
}

// A retained public handle can drop the entire connection closure at final release.
export function createBindingResources(): BindingResources {
  const state = signal<OperationBindingState>({ status: 'connected' });
  const resources: BindingResources = {
    state,
    disconnect: undefined,
    binding: {
      state: state.asReadonly(),
      disconnect() {
        if (resources.disconnect) resources.disconnect();
        else if (state().status === 'completed') state.set({ status: 'disconnected' });
      },
    },
  };
  return resources;
}
