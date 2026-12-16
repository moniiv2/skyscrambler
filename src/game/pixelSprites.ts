// Crisp pixel-art sprite matrices & offscreen canvas cache for 60fps arcade rendering

import { PLANE_SKINS_BY_ID } from '../config/skins';
import { MissilePattern, PlaneSkinId } from '../types/game';

type Palette = Record<string, string>;

const spriteCache = new Map<string, HTMLCanvasElement>();

function getSpriteCanvas(
  key: string,
  matrix: string[],
  palette: Palette,
  pixelSize: number
): HTMLCanvasElement {
  const cacheKey = `${key}_${pixelSize}`;
  const existing = spriteCache.get(cacheKey);
  if (existing) return existing;

  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const canvas = document.createElement('canvas');
  canvas.width = cols * pixelSize;
  canvas.height = rows * pixelSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    for (let r = 0; r < rows; r++) {
      const row = matrix[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
      }
    }
  }
  spriteCache.set(cacheKey, canvas);
  return canvas;
}

// Player Airplane (facing right, 18x11)
const PLAYER_SPRITE_A = [
  '..RR..............',
  '.RRRR.............',
  '.RWWWR.....CCC....',
  '.WWWWWW...CCLLC...',
  'BWWWWWWWWWWWWWWYY.',
  'BBWWWWBBBBWWWWWRRY',
  '.BBBBBBBBBBBBBBYY.',
  '....GGGGGGGG......',
  '.....GGGGGG.......',
  '......B..B........',
  '.....WW..WW.......',
];

const PLAYER_SPRITE_B = [
  '..RR..............',
  '.RRRR.............',
  '.RWWWR.....CCC....',
  '.WWWWWW...CCLLC...',
  'BWWWWWWWWWWWWWW.Y.',
  'BBWWWWBBBBWWWWWRRY',
  '.BBBBBBBBBBBBBB.Y.',
  '....GGGGGGGG......',
  '.....GGGGGG.......',
  '......B..B........',
  '.....WW..WW.......',
];

// Collectible Pixel Coin (8x8, 3 animation frames for crisp spinning shine)
const COIN_FRAME_0 = [
  '..KKKK..',
  '.KGGGGK.',
  'KGGLLGGK',
  'KGGLSGGK',
  'KGGLSGGK',
  'KGGDDGGK',
  '.KDDDDK.',
  '..KKKK..',
];

const COIN_FRAME_1 = [
  '...KK...',
  '..KGGK..',
  '.KGLGGK.',
  '.KGLSGK.',
  '.KGLSGK.',
  '.KGDGGK.',
  '..KDDK..',
  '...KK...',
];

const COIN_FRAME_2 = [
  '...KK...',
  '...KK...',
  '..KGGK..',
  '..KLLK..',
  '..KLLK..',
  '..KDDK..',
  '...KK...',
  '...KK...',
];

const COIN_PALETTE: Palette = {
  K: '#0F172A',
  G: '#FACC15',
  L: '#FEF08A',
  S: '#FFFFFF',
  D: '#D97706',
};

// Enemy Interceptor Jet (facing left, 19x11)
const ENEMY_SPRITE_A = [
  '..............KKK..',
  '.............KRRRK.',
  '....AAA......KRRK..',
  '..AAYYAA....KKKK...',
  '.KDDDDDDDDDDDDDDFF.',
  'KKKDDDDDRRRRDDDDFFO',
  '.KKKKKKKKKKKKKKKFF.',
  '......RRRRRR.......',
  '.......RRRR........',
  '........KK.........',
  '................... ',
].map((row) => row.slice(0, 19));

const ENEMY_SPRITE_B = [
  '..............KKK..',
  '.............KRRRK.',
  '....AAA......KRRK..',
  '..AAYYAA....KKKK...',
  '.KDDDDDDDDDDDDDD.F.',
  'KKKDDDDDRRRRDDDDFFO',
  '.KKKKKKKKKKKKKKK.F.',
  '......RRRRRR.......',
  '.......RRRR........',
  '........KK.........',
  '................... ',
].map((row) => row.slice(0, 19));

const ENEMY_PALETTE: Palette = {
  K: '#1E293B',
  D: '#475569',
  R: '#DC2626',
  A: '#F59E0B',
  Y: '#FEF08A',
  F: '#FB923C',
  O: '#FEF08A',
};

// Missiles (facing left, 12x6)
const MISSILE_MATRIX = [
  '.........RR.',
  '..WWWWWWWW..',
  'TTWWWWWWWWFF',
  'TTWWWWWWWWFF',
  '..WWWWWWWW..',
  '.........RR.',
];

const MISSILE_PALETTES: Record<MissilePattern, Palette> = {
  straight: {
    T: '#EF4444',
    W: '#F1F5F9',
    R: '#DC2626',
    F: '#FACC15',
  },
  aimed: {
    T: '#F97316',
    W: '#CBD5E1',
    R: '#EA580C',
    F: '#FDE047',
  },
  predictive: {
    T: '#FACC15',
    W: '#FEF9C3',
    R: '#0EA5E9',
    F: '#F97316',
  },
  wave: {
    T: '#A855F7',
    W: '#E9D5FF',
    R: '#7E22CE',
    F: '#38BDF8',
  },
  seeker: {
    T: '#EC4899',
    W: '#FCE7F3',
    R: '#BE185D',
    F: '#22D3EE',
  },
};

// Pixel Bird (facing left, 12x9, 2 frames)
const BIRD_FRAME_UP = [
  '....KK......',
  '...KWWK.....',
  '..KWWWWK....',
  '.KKBBBBKK...',
  'YYBBBBBBBK..',
  '..KBBBBBBKK.',
  '...KKKKKK...',
  '....K..K....',
  '............',
];

const BIRD_FRAME_DOWN = [
  '............',
  '...KKKK.....',
  '..KBBBBK....',
  'YYBBBBBBBK..',
  '..KWWWWBBKK.',
  '...KWWWK....',
  '....KWWK....',
  '.....KK.....',
  '............',
];

const BIRD_PALETTE: Palette = {
  K: '#0F172A',
  W: '#FEF08A',
  B: '#FB923C',
  Y: '#FACC15',
};

// Pixel Cloud (18x8)
const CLOUD_MATRIX = [
  '......WWWWWW......',
  '....WWWWWWWWWW....',
  '..WWWWWWWWWWWWWW..',
  '.WWWWWWWWWWWWWWWW.',
  'WWWWWWWWWWWWWWWWWW',
  'LLLLLLLLLLLLLLLLLL',
  '.LLLLLLLLLLLLLLLL.',
  '..................',
];

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  propFrame: number,
  angleRad: number,
  skinId: PlaneSkinId = 'classic'
): void {
  const skin = PLANE_SKINS_BY_ID[skinId] ?? PLANE_SKINS_BY_ID.classic;
  const frameKey = propFrame % 2 === 0 ? 'a' : 'b';
  const sprite = getSpriteCanvas(
    `player_${skin.id}_${frameKey}`,
    frameKey === 'a' ? PLAYER_SPRITE_A : PLAYER_SPRITE_B,
    skin.palette,
    scale
  );
  ctx.save();
  ctx.translate(x + sprite.width / 2, y + sprite.height / 2);
  ctx.rotate(angleRad);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  ctx.restore();
}

export function drawCoinSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  spinFrame: number
): void {
  const frames = [COIN_FRAME_0, COIN_FRAME_1, COIN_FRAME_2, COIN_FRAME_1];
  const idx = Math.abs(spinFrame) % frames.length;
  const sprite = getSpriteCanvas(`coin_${idx}`, frames[idx], COIN_PALETTE, scale);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y));
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  burnerFrame: number,
  angleRad = 0
): void {
  const sprite = getSpriteCanvas(
    burnerFrame % 2 === 0 ? 'enemy_a' : 'enemy_b',
    burnerFrame % 2 === 0 ? ENEMY_SPRITE_A : ENEMY_SPRITE_B,
    ENEMY_PALETTE,
    scale
  );
  ctx.save();
  ctx.translate(x + sprite.width / 2, y + sprite.height / 2);
  ctx.rotate(angleRad);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  ctx.restore();
}

export function drawMissileSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: MissilePattern,
  angleRad: number
): void {
  const sprite = getSpriteCanvas(`missile_${kind}`, MISSILE_MATRIX, MISSILE_PALETTES[kind], scale);
  ctx.save();
  ctx.translate(x + sprite.width / 2, y + sprite.height / 2);
  ctx.rotate(angleRad);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  ctx.restore();
}

export function drawBirdSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  wingUp: boolean
): void {
  const sprite = getSpriteCanvas(
    wingUp ? 'bird_up' : 'bird_down',
    wingUp ? BIRD_FRAME_UP : BIRD_FRAME_DOWN,
    BIRD_PALETTE,
    scale
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y));
}

export function drawCloudSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  dark: boolean
): void {
  const palette: Palette = dark
    ? { W: '#334155', L: '#1E293B' }
    : { W: '#FFFFFF', L: '#DBEAFE' };
  const sprite = getSpriteCanvas(dark ? 'cloud_dark' : 'cloud_light', CLOUD_MATRIX, palette, scale);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y));
}
