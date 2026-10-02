import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { Player } from '../../core/models';
import { GameEntry } from '../../state/compare';
import { Avatar } from '../avatar/avatar';

/** Up to two initials from the game's name, for the cover fallback. */
export function gameInitials(name: string): string {
  return name
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

@Component({
  selector: 'app-game-card',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-card.html',
  styleUrl: './game-card.scss',
})
export class GameCard {
  readonly game = input.required<GameEntry>();
  /** The players who own the game, in lobby order. */
  readonly owners = input.required<readonly Player[]>();
  /** Number of valid players in the lobby. */
  readonly totalPlayers = input.required<number>();

  private readonly appid = computed(() => this.game().appid);

  // Reset per game; until the cover loads (or if it fails) the gradient with initials shows.
  protected readonly coverLoaded = linkedSignal({ source: this.appid, computation: () => false });
  protected readonly coverFailed = linkedSignal({ source: this.appid, computation: () => false });

  protected readonly coverUrl = computed(
    () => `https://cdn.akamai.steamstatic.com/steam/apps/${this.appid()}/header.jpg`,
  );
  protected readonly storeUrl = computed(() => `https://store.steampowered.com/app/${this.appid()}`);
  protected readonly initials = computed(() => gameInitials(this.game().name));
  protected readonly gradient = computed(() => {
    const hue = (this.appid() * 47) % 360;
    return `linear-gradient(135deg, hsl(${hue} 32% 24%), hsl(${(hue + 40) % 360} 28% 16%))`;
  });
  protected readonly everyone = computed(
    () => this.totalPlayers() >= 2 && this.owners().length === this.totalPlayers(),
  );
  protected readonly ownersLabel = computed(() =>
    this.totalPlayers() >= 2
      ? `${this.owners().length} de ${this.totalPlayers()}`
      : 'na biblioteca',
  );
}
