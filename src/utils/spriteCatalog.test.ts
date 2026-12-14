import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_SPRITE_SHEETS,
  COMMON_STYLE_PROMPT,
  CREATURES,
  PET_NEUTRAL_RULE,
  composeFullPrompt,
} from './spriteCatalog';
import {
  computeContentBounds,
  computeTargetPlacement,
  getTargetSheetDimensions,
  stripExteriorBackground,
} from './spriteMath';

test('catalog includes all 22 creatures and 58 sprite sheets from prompt spec', () => {
  assert.equal(CREATURES.length, 22);
  assert.equal(ALL_SPRITE_SHEETS.length, 58);

  const filenames = new Set(ALL_SPRITE_SHEETS.map((s) => s.filename));
  assert.equal(filenames.size, 58);

  const expectedRequired = [
    'cow_walk.png',
    'cow_idle.png',
    'cow_eat.png',
    'boar_eat.png',
    'cat_pet_walk.png',
    'dog_pet_idle.png',
    'butterfly.png',
    'bird.png',
    'fish_koi.png',
    'crab.png',
  ];
  for (const name of expectedRequired) {
    assert.ok(filenames.has(name), `Missing expected sheet ${name}`);
  }
});

test('walk and bird sheets are 6 frames (1536x256); idle, eat, and other ambient sheets are 4 frames (1024x256)', () => {
  for (const sheet of ALL_SPRITE_SHEETS) {
    const dims = getTargetSheetDimensions(sheet.frames, 256);
    assert.equal(sheet.width, dims.width);
    assert.equal(sheet.height, 256);

    if (sheet.animationType === 'walk' || sheet.creatureId === 'bird') {
      assert.equal(sheet.frames, 6);
      assert.equal(sheet.width, 1536);
    } else {
      assert.equal(sheet.frames, 4);
      assert.equal(sheet.width, 1024);
    }
  }
});

test('pet variants include neutral grey fur tinting prompt instruction', () => {
  const catPetSheets = ALL_SPRITE_SHEETS.filter((s) => s.creatureId === 'cat_pet');
  const dogPetSheets = ALL_SPRITE_SHEETS.filter((s) => s.creatureId === 'dog_pet');
  assert.equal(catPetSheets.length, 3);
  assert.equal(dogPetSheets.length, 3);

  for (const sheet of [...catPetSheets, ...dogPetSheets]) {
    const full = composeFullPrompt(COMMON_STYLE_PROMPT, sheet.sheetPrompt);
    assert.ok(full.includes(PET_NEUTRAL_RULE));
    assert.ok(full.includes('Every frame is exactly 256x256 pixels'));
  }
});

test('stripExteriorBackground removes white exterior while preserving interior white enclosed by dark outline', () => {
  // 5x5 image: exterior is white (255,255,255,255), border at x/y=1..3 is dark brown outline, center (2,2) is white wool
  const w = 5;
  const h = 5;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isOutline = (x >= 1 && x <= 3 && y >= 1 && y <= 3) && !(x === 2 && y === 2);
      if (isOutline) {
        rgba[idx] = 45;
        rgba[idx + 1] = 28;
        rgba[idx + 2] = 18;
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
      }
    }
  }

  const cleaned = stripExteriorBackground(rgba, w, h, 36);
  // Corner (0,0) should now be transparent
  assert.equal(cleaned[3], 0);
  // Center (2,2) white wool inside outline MUST remain opaque
  const centerIdx = (2 * w + 2) * 4;
  assert.equal(cleaned[centerIdx + 3], 255);

  const bounds = computeContentBounds(cleaned, w, h);
  assert.equal(bounds.isEmpty, false);
  assert.equal(bounds.minX, 1);
  assert.equal(bounds.maxX, 3);
  assert.equal(bounds.width, 3);
  assert.equal(bounds.height, 3);
});

test('computeTargetPlacement centers sprite horizontally and aligns feet to bottom edge', () => {
  const rect = computeTargetPlacement(100, 100, 256, 0.85, 2);
  assert.equal(rect.dh, 216);
  assert.equal(rect.dw, 216);
  assert.equal(rect.dx, 20);
  assert.equal(rect.dy + rect.dh, 254);
});
