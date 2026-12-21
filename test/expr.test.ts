import { describe, expect, it } from 'vitest';
import { evaluate, parse, refs } from '../src/kernel/expr.js';

const vars: Record<string, number> = { 'source.attack': 12, 'event.damage': 40, 'event.crit': 1, 'target.health.missing': 25, stacks: 3 };
const r = (p: string[]) => {
  const k = p.join('.');
  if (!(k in vars)) throw new Error(`no ${k}`);
  return vars[k];
};
const ev = (s: string | number) => evaluate(s, r);

describe('expression language', () => {
  it('passes plain numbers through', () => {
    expect(ev(7)).toBe(7);
  });

  it('respects precedence and parentheses', () => {
    expect(ev('2 + 3 * 4')).toBe(14);
    expect(ev('(2 + 3) * 4')).toBe(20);
    expect(ev('10 - 4 - 3')).toBe(3);
    expect(ev('-2 * 3')).toBe(-6);
  });

  it('looks up dotted paths', () => {
    expect(ev('source.attack * 1.5')).toBe(18);
    expect(ev('event.damage * 0.1')).toBe(4);
    expect(ev('target.health.missing')).toBe(25);
    expect(ev('3 * stacks')).toBe(9);
  });

  it('supports comparisons and boolean logic as 0/1', () => {
    expect(ev('event.crit')).toBe(1);
    expect(ev('event.damage > 30 && event.crit')).toBe(1);
    expect(ev('event.damage < 30 || !event.crit')).toBe(0);
    expect(ev('source.attack == 12')).toBe(1);
  });

  it('has min, max, floor', () => {
    expect(ev('min(source.attack, 5)')).toBe(5);
    expect(ev('max(1, 2, 3)')).toBe(3);
    expect(ev('floor(7 / 2)')).toBe(3);
  });

  it('treats division by zero as 0', () => {
    expect(ev('5 / 0')).toBe(0);
  });

  it('rejects anything outside the grammar', () => {
    expect(() => parse('source.attack +')).toThrow(/end/);
    expect(() => parse('eval(1)')).toThrow(/Unknown function/);
    expect(() => parse('1 $ 2')).toThrow(/Bad expression/);
    expect(() => parse('(1 + 2')).toThrow(/Expected/);
    expect(() => parse('1 2')).toThrow(/Unexpected/);
  });

  it('lists references for the linter', () => {
    expect(refs('source.attack * 2 + max(target.health.missing, stacks)')).toEqual([
      ['source', 'attack'], ['target', 'health', 'missing'], ['stacks'],
    ]);
    expect(refs(5)).toEqual([]);
  });
});
