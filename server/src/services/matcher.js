import { campus as defaultCampus } from '../config/campus.js';
import { cosineSimilarity, tokenIntersection, tokenize } from '../utils/text.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ELIGIBLE_STATUSES = new Set(['open', 'matched']);

function scoreLocation(lost, found, campus) {
  if (lost.zone === 'other' || found.zone === 'other') {
    return 5;
  }
  if (lost.zone && lost.zone === found.zone) {
    if (lost.floor && found.floor && lost.floor === found.floor) {
      return 20;
    }
    return 15;
  }
  if (campus.isAdjacent(lost.zone, found.zone)) {
    return 10;
  }
  return 0;
}

function scoreDate(lostDate, foundDate) {
  const diffDays = Math.abs(foundDate.getTime() - lostDate.getTime()) / MS_PER_DAY;
  if (diffDays <= 1) return 15;
  if (diffDays >= 14) return 0;
  return (15 * (14 - diffDays)) / 13;
}

function scoreAttributes(lost, found) {
  let pts = 0;
  const lostColor = (lost.color || '').trim().toLowerCase();
  const foundColor = (found.color || '').trim().toLowerCase();
  if (lostColor && foundColor && lostColor === foundColor) {
    pts += 5;
  }

  const lostBrand = (lost.brand || '').trim().toLowerCase();
  const foundBrand = (found.brand || '').trim().toLowerCase();
  if (lostBrand && foundBrand && lostBrand === foundBrand) {
    pts += 5;
  }

  return pts;
}

export function scoreMatch(lost, found, campus = defaultCampus) {
  if (!lost || !found) return null;
  if (lost.type && lost.type !== 'lost') return null;
  if (found.type && found.type !== 'found') return null;
  if (lost.category !== found.category) return null;
  if (!ELIGIBLE_STATUSES.has(lost.status) || !ELIGIBLE_STATUSES.has(found.status)) {
    return null;
  }

  const lostDate = new Date(lost.date);
  const foundDate = new Date(found.date);
  if (Number.isNaN(lostDate.getTime()) || Number.isNaN(foundDate.getTime())) {
    return null;
  }

  if (foundDate.getTime() < lostDate.getTime() - MS_PER_DAY) {
    return null;
  }

  const lostText = [lost.title, lost.description, lost.color, lost.brand].filter(Boolean).join(' ');
  const foundText = [found.title, found.description, found.color, found.brand].filter(Boolean).join(' ');

  const lostTokens = tokenize(lostText);
  const foundTokens = tokenize(foundText);

  const category = 30;
  const rawText = cosineSimilarity(lostTokens, foundTokens) * 25;
  const location = scoreLocation(lost, found, campus);
  const rawDate = scoreDate(lostDate, foundDate);
  const attributes = scoreAttributes(lost, found);

  const sharedWords = tokenIntersection(lostTokens, foundTokens);
  const score = Math.min(
    100,
    Math.round(category + rawText + location + rawDate + attributes)
  );

  return {
    score,
    breakdown: {
      category,
      text: Number(rawText.toFixed(2)),
      location,
      date: Number(rawDate.toFixed(2)),
      attributes,
    },
    sharedWords,
  };
}
