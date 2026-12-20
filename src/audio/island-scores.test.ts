import { describe, it, expect } from 'vitest';
import { SCORE_SPECS, ISLAND_SCORE_NAMES } from './scores';

describe('Island Score Definitions', () => {
  it('all island scores have BPM defined', () => {
    for (const name of ISLAND_SCORE_NAMES) {
      expect(SCORE_SPECS[name]).toBeDefined();
      expect(typeof SCORE_SPECS[name].bpm).toBe('number');
      expect(SCORE_SPECS[name].bpm).toBeGreaterThan(0);
    }
  });

  it('island scores have valid note structures', () => {
    for (const name of ISLAND_SCORE_NAMES) {
      const spec = SCORE_SPECS[name];
      expect(Array.isArray(spec.notes)).toBe(true);
      expect(spec.notes.length).toBeGreaterThan(0);
      for (const note of spec.notes) {
        expect(note).toHaveProperty('beat');
        expect(note).toHaveProperty('instrument');
        expect(note).toHaveProperty('duration');
      }
    }
  });

  it('island scores have valid BPM ranges', () => {
    const bpmValues = ISLAND_SCORE_NAMES.map(name => SCORE_SPECS[name].bpm);
    expect(Math.min(...bpmValues)).toBeGreaterThan(20);
    expect(Math.max(...bpmValues)).toBeLessThan(200);
  });
});