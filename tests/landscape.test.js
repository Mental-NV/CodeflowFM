import test from 'node:test';
import assert from 'node:assert/strict';
import { landscapeFits } from '../src/landscape.js';

function rect(left, top, width, height) {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

test('the desktop mast clears both launch cards, but a third column can cover it', () => {
  const area = rect(0, 88, 1440, 700);
  const cards = [rect(72, 326, 411, 146), rect(505, 326, 411, 146)];
  assert.equal(landscapeFits(area, cards, 'wide'), true);
  assert.equal(landscapeFits(area, [...cards, rect(938, 326, 411, 146)], 'wide'), false);
});

test('the phone mast fits below the cards until the available height shrinks', () => {
  const cards = [rect(24, 129, 324, 118), rect(24, 269, 324, 118)];
  assert.equal(landscapeFits(rect(0, 68, 390, 664), cards, 'phone'), true);
  assert.equal(landscapeFits(rect(0, 68, 390, 487), cards, 'phone'), false);
});

test('letterboxed scenery is positioned relative to the bottom right corner', () => {
  const area = rect(0, 88, 1680, 450);
  assert.equal(landscapeFits(area, [rect(1370, 245, 230, 100)], 'wide'), false);
  assert.equal(landscapeFits(area, [rect(880, 245, 420, 100)], 'wide'), true);
});
