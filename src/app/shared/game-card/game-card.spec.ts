import { TestBed } from '@angular/core/testing';
import { Player } from '../../core/models';
import { GameEntry } from '../../state/compare';
import { GameCard, gameInitials } from './game-card';

function player(steamid: string, name: string, color: number): Player {
  return { steamid, name, avatar: `https://avatars.example/${steamid}.jpg`, color, status: 'ready', games: [] };
}

const A = player('1', 'rafa_bk', 1);
const B = player('2', 'lunatica', 2);
const GAME: GameEntry = { appid: 548430, name: 'Deep Rock Galactic', owners: ['1', '2'], coop: true, vs: false };

describe('gameInitials', () => {
  it('takes the first letter of up to two words', () => {
    expect(gameInitials('Deep Rock Galactic')).toBe('DR');
    expect(gameInitials("Don't Starve Together")).toBe('DT');
    expect(gameInitials('Overcooked! 2')).toBe('O2');
    expect(gameInitials('Valheim')).toBe('V');
  });
});

describe('GameCard', () => {
  async function render(owners: Player[], totalPlayers: number) {
    const fixture = TestBed.createComponent(GameCard);
    fixture.componentRef.setInput('game', GAME);
    fixture.componentRef.setInput('owners', owners);
    fixture.componentRef.setInput('totalPlayers', totalPlayers);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the Steam cover, name and a link to the store page', async () => {
    const { el } = await render([A, B], 2);

    expect(el.querySelector<HTMLImageElement>('.cover-img')?.src).toBe(
      'https://cdn.akamai.steamstatic.com/steam/apps/548430/header.jpg',
    );
    expect(el.querySelector('.title')?.textContent).toContain('Deep Rock Galactic');
    const link = el.querySelector<HTMLAnchorElement>('a.card')!;
    expect(link.href).toBe('https://store.steampowered.com/app/548430');
    expect(link.target).toBe('_blank');
  });

  it('falls back to the gradient with initials when the cover fails', async () => {
    const { fixture, el } = await render([A], 1);
    expect(el.querySelector('.cover-initials')?.textContent).toBe('DR');

    el.querySelector('.cover-img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(el.querySelector('.cover-img')).toBeNull();
    expect(el.querySelector('.cover-initials')?.textContent).toBe('DR');
  });

  it('hides the initials once the cover loads', async () => {
    const { fixture, el } = await render([A], 1);

    el.querySelector('.cover-img')!.dispatchEvent(new Event('load'));
    await fixture.whenStable();

    expect(el.querySelector('.cover-initials')).toBeNull();
  });

  it('shows the "Todos têm" badge and "X de K" only when everyone owns it', async () => {
    let { el } = await render([A, B], 2);
    expect(el.querySelector('.badge')?.textContent).toContain('Todos têm');
    expect(el.querySelector('.owners-label')?.textContent).toBe('2 de 2');

    ({ el } = await render([A], 3));
    expect(el.querySelector('.badge')).toBeNull();
    expect(el.querySelector('.owners-label')?.textContent).toBe('1 de 3');
  });

  it('says "na biblioteca" with a single player', async () => {
    const { el } = await render([A], 1);
    expect(el.querySelector('.badge')).toBeNull();
    expect(el.querySelector('.owners-label')?.textContent).toBe('na biblioteca');
  });

  it('renders one named avatar per owner', async () => {
    const { el } = await render([A, B], 2);
    const avatars = [...el.querySelectorAll('app-avatar')];
    expect(avatars.map((a) => a.getAttribute('aria-label'))).toEqual(['rafa_bk', 'lunatica']);
  });
});
