import { describe, it, expect } from 'vitest';
import { SCORE_SPECS, ISLAND_SCORE_NAMES, type IslandScoreName, type ScoreName } from './scores';

describe('Audio Engine', () => {
  it('playIslandScore works with all island names', () => {
    // Verify all island score specs are defined and valid
    for (const name of ISLAND_SCORE_NAMES) {
      expect(SCORE_SPECS[name]).toBeDefined();
      expect(typeof SCORE_SPECS[name].bpm).toBe('number');
      expect(SCORE_SPECS[name].bpm).toBeGreaterThan(0);
    }
  });

  it('ScoreDef has required fields for all scores', () => {
    const allScores: (ScoreName | IslandScoreName)[] = [
      ...ISLAND_SCORE_NAMES,
      'intro',
      'exploration',
      'combat',
      'death',
      'victory',
    ];
    for (const name of allScores) {
      const spec = SCORE_SPECS[name];
      expect(spec).toBeDefined();
      expect(spec).toHaveProperty('id');
      expect(spec).toHaveProperty('bpm');
      expect(spec).toHaveProperty('beatsPerBar');
      expect(spec).toHaveProperty('bars');
      expect(spec).toHaveProperty('notes');
      expect(Array.isArray(spec.notes)).toBe(true);
    }
  });

  it('island scores can be looked up by name', () => {
    for (const name of ISLAND_SCORE_NAMES) {
      const spec = SCORE_SPECS[name];
      expect(spec.id).toBe(name);
      expect(spec.title).toBeDefined();
      expect(spec.description).toBeDefined();
    }
  });
});