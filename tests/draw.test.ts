import { describe, expect, it } from 'vitest';
import { performSingleCycleDraw } from '../shared/draw';
import {
  MAX_NAME_LENGTH,
  MAX_PARTICIPANTS,
  normalizeParticipantNames,
  validateDrawInput,
} from '../shared/validation';

describe('performSingleCycleDraw (CSPRNG single cycle + order preservation)', () => {
  it('returns empty list for fewer than 2 participants', () => {
    expect(performSingleCycleDraw([])).toEqual([]);
    expect(performSingleCycleDraw(['Ana'])).toEqual([]);
  });

  it('guarantees single cycle, zero self-draws, uniform pairs, and preserved input order', () => {
    const names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Érica'];
    const iterations = 10_000;
    const pairCounts: Record<string, Record<string, number>> = Object.fromEntries(
      names.map((g) => [g, Object.fromEntries(names.map((r) => [r, 0]))])
    );

    let chainMatchesInputOrder = 0;

    for (let k = 0; k < iterations; k++) {
      const pairs = performSingleCycleDraw(names);
      expect(pairs).toHaveLength(names.length);

      // Ordem exibida SEMPRE independente do ciclo sorteado
      expect(pairs.map((p) => p.giver)).toEqual(names);
      expect(pairs.map((p) => p.displayOrder)).toEqual([0, 1, 2, 3, 4]);

      const isTrivialOrder = pairs.every(
        (p, idx) => p.receiver === pairs[(idx + 1) % pairs.length]!.giver
      );
      if (isTrivialOrder) chainMatchesInputOrder++;

      const nextByGiver = new Map<string, string>();
      for (const { giver, receiver } of pairs) {
        expect(giver).not.toBe(receiver);
        nextByGiver.set(giver, receiver);
        pairCounts[giver]![receiver]! += 1;
      }

      let curr = names[0]!;
      let steps = 0;
      do {
        curr = nextByGiver.get(curr)!;
        steps++;
      } while (curr !== names[0] && steps <= names.length + 1);
      expect(steps).toBe(names.length);
    }

    expect(chainMatchesInputOrder / iterations).toBeLessThan(0.08);

    for (const g of names) {
      for (const r of names) {
        if (g === r) {
          expect(pairCounts[g]![r]).toBe(0);
        } else {
          const observed = pairCounts[g]![r]! / iterations;
          expect(observed).toBeGreaterThan(0.22);
          expect(observed).toBeLessThan(0.28);
        }
      }
    }
  });

  it('supports maximum 100 participants in a single valid cycle', () => {
    const names = Array.from({ length: MAX_PARTICIPANTS }, (_, i) => `Participante ${i + 1}`);
    const pairs = performSingleCycleDraw(names);
    expect(pairs).toHaveLength(MAX_PARTICIPANTS);
    expect(pairs.map((p) => p.giver)).toEqual(names);
  });
});

describe('validation and deduplication', () => {
  it('deduplicates case-insensitively while preserving first occurrence casing', () => {
    const res = normalizeParticipantNames(['Maria', 'maria', 'MARIA ', '  João', 'joão', '']);
    expect(res.names).toEqual(['Maria', 'João']);
    expect(res.removedDuplicatesCount).toBe(3);
  });

  it('enforces name length and participant bounds', () => {
    expect(validateDrawInput(['A']).ok).toBe(false);
    expect(validateDrawInput(['A'.repeat(MAX_NAME_LENGTH + 1), 'B']).ok).toBe(false);
    expect(
      validateDrawInput(Array.from({ length: MAX_PARTICIPANTS + 1 }, (_, i) => `P${i}`)).ok
    ).toBe(false);

    const valid = validateDrawInput(['Ana', 'Bia', 'ana'], '  Ceia da Família  ');
    expect(valid).toEqual({
      ok: true,
      names: ['Ana', 'Bia'],
      removedDuplicatesCount: 1,
      eventTitle: 'Ceia da Família',
    });
  });
});
