import type { KeyboardEvent } from 'react';

/** Macht eine klickbare Zeile auch per Tastatur bedienbar. */
export function pressable(run: () => void) {
  return {
    tabIndex: 0,
    onClick: run,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      run();
    },
  };
}
