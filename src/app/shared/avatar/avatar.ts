import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { Player } from '../../core/models';

/**
 * Round player avatar: the Steam profile photo framed by the player's color,
 * or the name's initial on that color when there is no photo (or it fails to load).
 */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showPhoto()) {
      <img [src]="player().avatar" alt="" decoding="async" (error)="broken.set(true)" />
    } @else {
      {{ initial() }}
    }
  `,
  styleUrl: './avatar.scss',
  host: {
    class: 'avatar',
    '[class.has-photo]': 'showPhoto()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.44',
    '[style.background]': 'color()',
    '[attr.title]': 'player().name',
    '[attr.role]': 'decorative() ? null : "img"',
    '[attr.aria-label]': 'decorative() ? null : player().name',
    '[attr.aria-hidden]': 'decorative() ? "true" : null',
  },
})
export class Avatar {
  readonly player = input.required<Pick<Player, 'name' | 'avatar' | 'color'>>();
  readonly size = input(32);
  /** True when the name is already shown next to the avatar. */
  readonly decorative = input(false);

  /** Reset whenever the photo URL changes, so a new photo gets a new attempt. */
  protected readonly broken = linkedSignal({
    source: () => this.player().avatar,
    computation: () => false,
  });
  protected readonly showPhoto = computed(() => !!this.player().avatar && !this.broken());
  protected readonly color = computed(() => `var(--player-${this.player().color})`);
  protected readonly initial = computed(
    () => this.player().name.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? '?',
  );
}
