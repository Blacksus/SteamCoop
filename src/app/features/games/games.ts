import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Player } from '../../core/models';
import { GameEntry, GameMode, filterByMode } from '../../state/compare';
import { GamesFilter, LobbyStore } from '../../state/lobby.store';
import { GameCard } from '../../shared/game-card/game-card';
import { SegmentOption, SegmentedControl } from '../../shared/segmented-control/segmented-control';

const MAX_SKELETONS = 8;

function games(n: number): string {
  return `${n} ${n === 1 ? 'jogo' : 'jogos'}`;
}

/** Interface copy for each mode. */
const MODE_TEXT: Record<GameMode, { title: string; category: string }> = {
  coop: { title: 'Jogos coop online', category: 'Co-op online' },
  vs: { title: 'Jogos PvP online', category: 'PvP online' },
  all: { title: 'Jogos multiplayer online', category: 'Co-op ou PvP online' },
};

@Component({
  selector: 'app-games',
  imports: [GameCard, SegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games.html',
  styleUrl: './games.scss',
})
export class Games {
  protected readonly store = inject(LobbyStore);

  protected readonly validCount = computed(() => this.store.validPlayers().length);
  protected readonly loadingLibraries = computed(() =>
    this.store.players().some((p) => p.status === 'loading'),
  );
  protected readonly busy = computed(() => this.loadingLibraries() || this.store.checking());
  protected readonly onlyPrivate = computed(
    () => this.store.players().length > 0 && this.store.players().every((p) => p.status === 'private'),
  );
  protected readonly modeText = computed(() => MODE_TEXT[this.store.mode()]);
  protected readonly showingCommon = computed(
    () => this.store.canCompare() && this.store.filter() === 'common',
  );

  /** Visible games with their owners resolved to players, for the cards. */
  protected readonly cards = computed(() => {
    const byId = new Map(this.store.players().map((p) => [p.steamid, p]));
    return this.store.visibleGames().map((game: GameEntry) => ({
      game,
      owners: game.owners.map((id) => byId.get(id)).filter((p): p is Player => !!p),
    }));
  });

  protected readonly summary = computed(() => {
    const valid = this.store.validPlayers();
    const { union, common } = this.store.modeComparison();
    if (valid.length === 0) {
      return this.loadingLibraries() ? 'Carregando a biblioteca…' : '';
    }
    if (valid.length === 1) {
      return `${games(union.length)} com ${this.modeText().category} na biblioteca de ${valid[0].name}.`;
    }
    if (this.showingCommon()) {
      return `Mostrando ${games(common.length)} que todos os ${valid.length} jogadores têm.`;
    }
    return `${games(union.length)} no total · ${common.length} em comum entre os ${valid.length} jogadores.`;
  });

  protected readonly filterOptions = computed<SegmentOption<GamesFilter>[]>(() => {
    const { union, common } = this.store.modeComparison();
    return [
      { value: 'all', label: 'Todos', count: union.length },
      {
        value: 'common',
        label: 'Somente em comum',
        shortLabel: 'Em comum',
        count: common.length,
        icon: 'overlap',
      },
    ];
  });

  /** Mode counts follow the owners filter, so each one matches what its list would show. */
  protected readonly modeOptions = computed<SegmentOption<GameMode>[]>(() => {
    const comparison = this.store.comparison();
    const count = (mode: GameMode) => {
      const narrowed = filterByMode(comparison, mode);
      return (this.showingCommon() ? narrowed.common : narrowed.union).length;
    };
    return [
      { value: 'all', label: 'Tanto faz', count: count('all') },
      { value: 'coop', label: 'Coop', count: count('coop') },
      { value: 'vs', label: 'PvP', count: count('vs') },
    ];
  });

  protected readonly progress = computed(() => {
    const { done, total } = this.store.checkProgress();
    return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
  });

  /** Placeholder cards while libraries load or categories are still being checked. */
  protected readonly skeletons = computed(() => {
    if (!this.busy()) return [];
    const { done, total } = this.store.checkProgress();
    const remaining = this.loadingLibraries() ? MAX_SKELETONS : total - done;
    return Array.from({ length: Math.min(remaining, MAX_SKELETONS) }, (_, i) => i);
  });
}
