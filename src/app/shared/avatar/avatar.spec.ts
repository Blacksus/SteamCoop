import { TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';

describe('Avatar', () => {
  async function render(player: { name: string; avatar: string; color: number }, decorative = false) {
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('player', player);
    fixture.componentRef.setInput('decorative', decorative);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the Steam photo framed by the player color', async () => {
    const { el } = await render({ name: 'rafa_bk', avatar: 'https://avatars.example/a.jpg', color: 2 });

    expect(el.querySelector('img')?.getAttribute('src')).toBe('https://avatars.example/a.jpg');
    expect(el.classList).toContain('has-photo');
    expect(el.style.background).toBe('var(--player-2)');
    expect(el.getAttribute('title')).toBe('rafa_bk');
  });

  it('falls back to the initial when there is no photo or it fails to load', async () => {
    let { fixture, el } = await render({ name: 'lunatica', avatar: '', color: 1 });
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent?.trim()).toBe('L');

    ({ fixture, el } = await render({ name: '_kaique', avatar: 'https://avatars.example/k.jpg', color: 3 }));
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent?.trim()).toBe('K');
  });

  it('is labelled by the name unless decorative', async () => {
    let { el } = await render({ name: 'rafa_bk', avatar: '', color: 1 });
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe('rafa_bk');

    ({ el } = await render({ name: 'rafa_bk', avatar: '', color: 1 }, true));
    expect(el.getAttribute('role')).toBeNull();
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
