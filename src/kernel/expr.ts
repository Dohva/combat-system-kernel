// The tiny expression language: numbers, + - * /, comparisons, && ||, !,
// min/max/floor/ceil/abs, and dotted lookups like "target.health.missing".
// Nothing else, on purpose. Oddities belong in code, not in expressions.

export type Node =
  | { k: 'num'; v: number }
  | { k: 'ref'; path: string[] }
  | { k: 'un'; op: '-' | '!'; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; fn: string; args: Node[] };

export type Resolver = (path: string[]) => number;

const FNS: Record<string, (...a: number[]) => number> = {
  min: Math.min,
  max: Math.max,
  floor: Math.floor,
  ceil: Math.ceil,
  abs: Math.abs,
};

const PREC: Record<string, number> = {
  '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6,
};

const cache = new Map<string, Node>();

function tokenize(src: string): string[] {
  const re = /\s*(\d+(?:\.\d+)?|[A-Za-z_][\w.]*|>=|<=|==|!=|&&|\|\||[-+*/(),<>!])/y;
  const out: string[] = [];
  let i = 0;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) {
      if (/^\s*$/.test(src.slice(i))) break;
      throw new Error(`Bad expression "${src}" near position ${i}`);
    }
    out.push(m[1]);
    i = re.lastIndex;
  }
  return out;
}

export function parse(src: string): Node {
  const hit = cache.get(src);
  if (hit) return hit;
  const t = tokenize(src);
  let p = 0;
  const peek = () => t[p];
  const next = () => t[p++];
  const expect = (s: string) => {
    if (next() !== s) throw new Error(`Expected "${s}" in "${src}"`);
  };

  function primary(): Node {
    const tok = next();
    if (tok === undefined) throw new Error(`Unexpected end of "${src}"`);
    if (tok === '(') {
      const n = expr(0);
      expect(')');
      return n;
    }
    if (tok === '-' || tok === '!') return { k: 'un', op: tok, a: primary() };
    if (/^\d/.test(tok)) return { k: 'num', v: parseFloat(tok) };
    if (/^[A-Za-z_]/.test(tok)) {
      if (peek() === '(') {
        if (!(tok in FNS)) throw new Error(`Unknown function "${tok}" in "${src}"`);
        next();
        const args: Node[] = [];
        if (peek() !== ')') {
          args.push(expr(0));
          while (peek() === ',') {
            next();
            args.push(expr(0));
          }
        }
        expect(')');
        return { k: 'call', fn: tok, args };
      }
      if (tok === 'true') return { k: 'num', v: 1 };
      if (tok === 'false') return { k: 'num', v: 0 };
      return { k: 'ref', path: tok.split('.') };
    }
    throw new Error(`Unexpected "${tok}" in "${src}"`);
  }

  function expr(min: number): Node {
    let a = primary();
    for (;;) {
      const op = peek();
      const pr = op === undefined ? undefined : PREC[op];
      if (pr === undefined || pr <= min) return a;
      next();
      a = { k: 'bin', op: op!, a, b: expr(pr) };
    }
  }

  const node = expr(0);
  if (p < t.length) throw new Error(`Unexpected "${t[p]}" in "${src}"`);
  cache.set(src, node);
  return node;
}

function ev(n: Node, r: Resolver): number {
  switch (n.k) {
    case 'num':
      return n.v;
    case 'ref':
      return r(n.path);
    case 'un':
      return n.op === '-' ? -ev(n.a, r) : ev(n.a, r) ? 0 : 1;
    case 'call':
      return FNS[n.fn](...n.args.map((a) => ev(a, r)));
    case 'bin': {
      if (n.op === '&&') return ev(n.a, r) && ev(n.b, r) ? 1 : 0;
      if (n.op === '||') return ev(n.a, r) || ev(n.b, r) ? 1 : 0;
      const a = ev(n.a, r);
      const b = ev(n.b, r);
      switch (n.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? 0 : a / b;
        case '<': return +(a < b);
        case '>': return +(a > b);
        case '<=': return +(a <= b);
        case '>=': return +(a >= b);
        case '==': return +(a === b);
        case '!=': return +(a !== b);
      }
      throw new Error(`Unknown operator ${n.op}`);
    }
  }
}

export function evaluate(e: number | string, r: Resolver): number {
  return typeof e === 'number' ? e : ev(parse(e), r);
}

/** Every dotted reference in an expression, for the content linter. */
export function refs(e: number | string): string[][] {
  if (typeof e === 'number') return [];
  const out: string[][] = [];
  const walk = (n: Node): void => {
    if (n.k === 'ref') out.push(n.path);
    else if (n.k === 'un') walk(n.a);
    else if (n.k === 'bin') { walk(n.a); walk(n.b); }
    else if (n.k === 'call') n.args.forEach(walk);
  };
  walk(parse(e));
  return out;
}
