import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Avatar } from '../../shared/avatar/avatar';
import { LobbyStore } from '../../state/lobby.store';

@Component({
  selector: 'app-header',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  protected readonly store = inject(LobbyStore);

  protected readonly query = signal('');
  protected readonly error = signal('');
  /** Number of adds still waiting on Steam. */
  protected readonly pending = signal(0);

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.error.set('');
  }

  protected async restore(steamid: string): Promise<void> {
    this.error.set('');
    this.error.set((await this.store.restorePlayer(steamid)) ?? '');
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const value = this.query();
    this.error.set('');
    this.pending.update((n) => n + 1);
    try {
      const message = await this.store.addPlayer(value);
      if (message) this.error.set(message);
      // Keep whatever the user started typing meanwhile.
      else if (this.query() === value) this.query.set('');
    } finally {
      this.pending.update((n) => n - 1);
    }
  }
}
