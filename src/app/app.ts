import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Games } from './features/games/games';
import { Header } from './features/header/header';

@Component({
  selector: 'app-root',
  imports: [Header, Games],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
