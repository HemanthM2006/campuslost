import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreMatch } from '../src/services/matcher.js';
import { campus } from '../src/config/campus.js';

const baseLost = {
  type: 'lost',
  category: 'water-bottle',
  title: 'Blue Milton flask',
  description: 'Left my steel water bottle on a bench in the library',
  color: 'Blue',
  brand: 'Milton',
  zone: 'library',
  floor: '3',
  date: '2026-12-05T10:00:00.000Z',
  status: 'open',
};

const baseFound = {
  type: 'found',
  category: 'water-bottle',
  title: 'Blue Milton bottle',
  description: 'Found a steel water bottle on a bench in the library',
  color: 'blue',
  brand: 'milton',
  zone: 'library',
  floor: '3',
  date: '2026-12-05T14:00:00.000Z',
  status: 'open',
};

test('1. exact pair produces high score and full breakdown', () => {
  const res = scoreMatch(baseLost, baseFound, campus);
  assert.ok(res);
  assert.equal(res.breakdown.category, 30);
  assert.equal(res.breakdown.location, 20);
  assert.equal(res.breakdown.date, 15);
  assert.equal(res.breakdown.attributes, 10);
  assert.ok(res.breakdown.text > 20);
  assert.ok(res.score >= 95);
});

test('2. synonym pair matches (earbuds vs earphones)', () => {
  const lost = {
    ...baseLost,
    category: 'earphones',
    title: 'Black wireless earbuds',
    description: 'Lost Boat earbuds near canteen counter',
    color: 'Black',
    brand: 'Boat',
    zone: 'canteen',
    floor: 'ground',
  };
  const found = {
    ...baseFound,
    category: 'earphones',
    title: 'Black wireless earphones',
    description: 'Found Boat earphones near canteen counter',
    color: 'Black',
    brand: 'Boat',
    zone: 'canteen',
    floor: 'ground',
  };
  const res = scoreMatch(lost, found, campus);
  assert.ok(res);
  assert.ok(res.sharedWords.includes('earphone'));
  assert.ok(res.breakdown.text > 20);
  assert.ok(res.score >= 90);
});

test('3. same zone and same floor awards 20 location points', () => {
  const res = scoreMatch(baseLost, baseFound, campus);
  assert.equal(res.breakdown.location, 20);
});

test('4. same zone with different or missing floor awards 15 location points', () => {
  const diffFloor = scoreMatch(baseLost, { ...baseFound, floor: '1' }, campus);
  assert.equal(diffFloor.breakdown.location, 15);

  const missingFloor = scoreMatch(baseLost, { ...baseFound, floor: undefined }, campus);
  assert.equal(missingFloor.breakdown.location, 15);
});

test('5. adjacent zones score 10 in both directions', () => {
  const aToB = scoreMatch(
    { ...baseLost, zone: 'front-gate', floor: undefined },
    { ...baseFound, zone: 'two-wheeler-parking', floor: undefined },
    campus
  );
  assert.equal(aToB.breakdown.location, 10);

  // University building lists quadrangle as adjacent, quadrangle does not list university-building
  const uniToQuad = scoreMatch(
    { ...baseLost, zone: 'university-building', floor: '2' },
    { ...baseFound, zone: 'quadrangle', floor: undefined },
    campus
  );
  const quadToUni = scoreMatch(
    { ...baseLost, zone: 'quadrangle', floor: undefined },
    { ...baseFound, zone: 'university-building', floor: '2' },
    campus
  );
  assert.equal(uniToQuad.breakdown.location, 10);
  assert.equal(quadToUni.breakdown.location, 10);
});

test('6. distant dates decay linearly to 0 at 14 days', () => {
  const sevenDays = scoreMatch(
    baseLost,
    { ...baseFound, date: '2026-12-12T10:00:00.000Z' },
    campus
  );
  assert.ok(sevenDays.breakdown.date > 0 && sevenDays.breakdown.date < 15);

  const fourteenDays = scoreMatch(
    baseLost,
    { ...baseFound, date: '2026-12-19T10:00:00.000Z' },
    campus
  );
  assert.equal(fourteenDays.breakdown.date, 0);

  const twentyDays = scoreMatch(
    baseLost,
    { ...baseFound, date: '2026-12-25T10:00:00.000Z' },
    campus
  );
  assert.equal(twentyDays.breakdown.date, 0);
});

test('7. found date earlier than lost date minus 1 day returns null', () => {
  const twoDaysBefore = scoreMatch(
    baseLost,
    { ...baseFound, date: '2026-12-03T09:59:59.000Z' },
    campus
  );
  assert.equal(twoDaysBefore, null);

  const withinOneDayBefore = scoreMatch(
    baseLost,
    { ...baseFound, date: '2026-12-04T12:00:00.000Z' },
    campus
  );
  assert.ok(withinOneDayBefore);
});

test('8. different categories return null', () => {
  const res = scoreMatch(
    baseLost,
    { ...baseFound, category: 'charger' },
    campus
  );
  assert.equal(res, null);
});

test('9. color and brand bonuses apply case-insensitively (5 pts each)', () => {
  const neither = scoreMatch(
    { ...baseLost, color: 'Red', brand: 'Cello' },
    baseFound,
    campus
  );
  const colorOnly = scoreMatch(
    { ...baseLost, color: 'BLUE', brand: 'Cello' },
    baseFound,
    campus
  );
  const both = scoreMatch(baseLost, baseFound, campus);

  assert.equal(neither.breakdown.attributes, 0);
  assert.equal(colorOnly.breakdown.attributes, 5);
  assert.equal(both.breakdown.attributes, 10);
});

test('10. empty description does not crash and handles missing text gracefully', () => {
  const res = scoreMatch(
    { ...baseLost, title: 'Umbrella', description: '', color: '', brand: '' },
    { ...baseFound, title: 'Umbrella', description: '', color: '', brand: '' },
    campus
  );
  assert.ok(res);
  assert.equal(res.breakdown.text, 25);
  assert.deepEqual(res.sharedWords, ['umbrella']);

  const emptyBoth = scoreMatch(
    { ...baseLost, title: '', description: '', color: '', brand: '' },
    { ...baseFound, title: '', description: '', color: '', brand: '' },
    campus
  );
  assert.ok(emptyBoth);
  assert.equal(emptyBoth.breakdown.text, 0);
  assert.deepEqual(emptyBoth.sharedWords, []);
});

test('11. threshold boundary: near miss stays below 50 while valid match reaches >= 50', () => {
  const nearMiss = scoreMatch(
    {
      ...baseLost,
      title: 'Plastic bottle',
      description: 'Transparent sports sipper',
      color: 'Green',
      brand: 'Puma',
      zone: 'cricket-ground',
      floor: undefined,
      date: '2026-12-01T10:00:00.000Z',
    },
    {
      ...baseFound,
      title: 'Thermos mug',
      description: 'Silver office tumbler',
      color: 'Silver',
      brand: 'Cello',
      zone: 'library',
      floor: '2',
      date: '2026-12-16T10:00:00.000Z',
    },
    campus
  );
  assert.ok(nearMiss);
  assert.ok(nearMiss.score < 50, `Expected nearMiss score < 50, got ${nearMiss.score}`);

  const atThreshold = scoreMatch(
    {
      ...baseLost,
      title: 'Red bottle',
      description: '',
      color: 'Red',
      brand: '',
      zone: 'canteen',
      floor: 'ground',
      date: '2026-12-01T10:00:00.000Z',
    },
    {
      ...baseFound,
      title: 'Blue bottle',
      description: '',
      color: 'Blue',
      brand: '',
      zone: 'canteen',
      floor: 'ground',
      date: '2026-12-15T10:00:00.000Z',
    },
    campus
  );
  // 30 (category) + 12.5 (1 of 2 words) + 20 (same zone+floor) + 0 (14 days) + 0 = 62.5 -> 63 >= 50
  assert.ok(atThreshold.score >= 50);
});

test('12. sharedWords contains normalized intersection without stopwords', () => {
  const res = scoreMatch(baseLost, baseFound, campus);
  assert.ok(res.sharedWords.includes('blue'));
  assert.ok(res.sharedWords.includes('milton'));
  assert.ok(res.sharedWords.includes('bottle'));
  assert.ok(res.sharedWords.includes('library'));
  assert.ok(!res.sharedWords.includes('the'));
  assert.ok(!res.sharedWords.includes('in'));
});

test('13. ineligible item status returns null', () => {
  const closedLost = scoreMatch({ ...baseLost, status: 'closed' }, baseFound, campus);
  const returnedFound = scoreMatch(baseLost, { ...baseFound, status: 'returned' }, campus);
  assert.equal(closedLost, null);
  assert.equal(returnedFound, null);
});
