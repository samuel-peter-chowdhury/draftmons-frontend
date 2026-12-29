import {
  getCaptainPrice,
  getCaptainViolations,
  getEntryPoints,
  getForcedTeraTypeName,
  getTeraDisplay,
  isTeraGeneration,
  resolveTeraEligibility,
  sortTeraTypes,
  type TeraSeasonLike,
  type TeraSeasonPokemonLike,
} from './tera';

const T = {
  Grass: { id: 5, name: 'Grass' },
  Water: { id: 3, name: 'Water' },
  Fire: { id: 2, name: 'Fire' },
  Fairy: { id: 18, name: 'Fairy' },
  Steel: { id: 17, name: 'Steel' },
  Dragon: { id: 15, name: 'Dragon' },
  Stellar: { id: 19, name: 'Stellar' },
};

const season = (overrides: Partial<TeraSeasonLike> = {}): TeraSeasonLike => ({
  teraEnabled: true,
  teraEligibilityMode: 'OPEN',
  teraMaxPointValue: null,
  teraMaxCaptains: null,
  teraMaxTypesPerCaptain: 1,
  teraCostMode: 'NONE',
  teraCostValue: null,
  teraExtraTypeCost: 0,
  teraBannedTypes: [],
  ...overrides,
});

const sp = (
  name: string,
  pointValue: number | null,
  teraEligibility: TeraSeasonPokemonLike['teraEligibility'] = 'DEFAULT',
  teraPointValue: number | null = null,
): TeraSeasonPokemonLike => ({ pointValue, teraEligibility, teraPointValue, pokemon: { name } });

describe('isTeraGeneration', () => {
  it.each(['SV', 'Nat Dex'])('%s is tera-capable', (name) => {
    expect(isTeraGeneration(name)).toBe(true);
  });
  it.each(['Champions', 'SS', 'RB'])('%s is not tera-capable', (name) => {
    expect(isTeraGeneration(name)).toBe(false);
  });
});

describe('getForcedTeraTypeName', () => {
  it.each([
    ['Ogerpon', 'Grass'],
    ['Ogerpon-Teal-Tera', 'Grass'],
    ['ogerpon-wellspring', 'Water'],
    ['Ogerpon-Hearthflame-Tera', 'Fire'],
    ['Ogerpon-Cornerstone', 'Rock'],
    ['Terapagos', 'Stellar'],
    ['Terapagos-Terastal', 'Stellar'],
    ['Terapagos-Stellar', 'Stellar'],
  ])('%s is forced to %s', (name, type) => {
    expect(getForcedTeraTypeName(name)).toBe(type);
  });
  it.each(['Pikachu', 'Ogerponx'])('%s has no forced type', (name) => {
    expect(getForcedTeraTypeName(name)).toBeNull();
  });
});

describe('resolveTeraEligibility', () => {
  it('nothing is eligible when tera is disabled', () => {
    for (const override of ['DEFAULT', 'ALLOWED', 'BANNED'] as const) {
      expect(resolveTeraEligibility(season({ teraEnabled: false }), sp('A', 5, override))).toBe(
        false,
      );
    }
  });

  it('OPEN: DEFAULT true, BANNED false, ALLOWED true', () => {
    expect(resolveTeraEligibility(season(), sp('A', 5))).toBe(true);
    expect(resolveTeraEligibility(season(), sp('A', 5, 'BANNED'))).toBe(false);
    expect(resolveTeraEligibility(season(), sp('A', 5, 'ALLOWED'))).toBe(true);
  });

  it('MAX_POINTS (max 10)', () => {
    const s = season({ teraEligibilityMode: 'MAX_POINTS', teraMaxPointValue: 10 });
    expect(resolveTeraEligibility(s, sp('A', 10))).toBe(true);
    expect(resolveTeraEligibility(s, sp('A', 11))).toBe(false);
    expect(resolveTeraEligibility(s, sp('A', 11, 'ALLOWED'))).toBe(true);
    expect(resolveTeraEligibility(s, sp('A', 5, 'BANNED'))).toBe(false);
    expect(resolveTeraEligibility(s, sp('A', null))).toBe(true);
  });

  it('CUSTOM_LIST: DEFAULT false, ALLOWED true', () => {
    const s = season({ teraEligibilityMode: 'CUSTOM_LIST' });
    expect(resolveTeraEligibility(s, sp('A', 5))).toBe(false);
    expect(resolveTeraEligibility(s, sp('A', 5, 'ALLOWED'))).toBe(true);
  });

  it('forced type banned makes the pokemon ineligible', () => {
    expect(
      resolveTeraEligibility(
        season({ teraBannedTypes: [T.Stellar] }),
        sp('Terapagos', 10, 'ALLOWED'),
      ),
    ).toBe(false);
    expect(resolveTeraEligibility(season({ teraBannedTypes: [T.Grass] }), sp('Ogerpon', 10))).toBe(
      false,
    );
  });
});

describe('getCaptainPrice', () => {
  it('custom price wins in any mode', () => {
    for (const mode of ['NONE', 'MULTIPLIER', 'FLAT_ADD'] as const) {
      expect(
        getCaptainPrice(
          season({ teraCostMode: mode, teraCostValue: 2 }),
          sp('A', 9, 'DEFAULT', 16),
        ),
      ).toBe(16);
    }
  });

  it('NONE is the base price', () => {
    expect(getCaptainPrice(season(), sp('A', 9))).toBe(9);
  });

  it('MULTIPLIER rounds up', () => {
    const s = season({ teraCostMode: 'MULTIPLIER', teraCostValue: 1.5 });
    expect(getCaptainPrice(s, sp('A', 9))).toBe(14);
    expect(getCaptainPrice(s, sp('A', 10))).toBe(15);
    expect(getCaptainPrice(s, sp('A', 1))).toBe(2);
  });

  it('MULTIPLIER guards float error (10 × 1.1 → 11, not 12)', () => {
    expect(
      getCaptainPrice(season({ teraCostMode: 'MULTIPLIER', teraCostValue: 1.1 }), sp('A', 10)),
    ).toBe(11);
  });

  it('FLAT_ADD adds the value', () => {
    expect(
      getCaptainPrice(season({ teraCostMode: 'FLAT_ADD', teraCostValue: 3 }), sp('A', 9)),
    ).toBe(12);
  });

  it('treats a null base as 0', () => {
    expect(
      getCaptainPrice(season({ teraCostMode: 'FLAT_ADD', teraCostValue: 3 }), sp('A', null)),
    ).toBe(3);
  });
});

describe('getEntryPoints', () => {
  const captain = (types: { name: string }[]) => ({ isTeraCaptain: true, teraTypes: types });

  it('non-captain pays the base price', () => {
    expect(getEntryPoints(season(), sp('A', 9, 'DEFAULT', 16), { isTeraCaptain: false })).toBe(9);
  });

  it('one-type captain pays the captain price', () => {
    expect(getEntryPoints(season(), sp('A', 9, 'DEFAULT', 16), captain([T.Fairy]))).toBe(16);
  });

  it('3-type captain with extra cost 2 and captain price 15 pays 19', () => {
    const s = season({ teraExtraTypeCost: 2, teraMaxTypesPerCaptain: null });
    expect(
      getEntryPoints(s, sp('A', 9, 'DEFAULT', 15), captain([T.Fairy, T.Steel, T.Dragon])),
    ).toBe(19);
  });

  it('extra cost 0 leaves the captain price', () => {
    expect(
      getEntryPoints(season(), sp('A', 9, 'DEFAULT', 15), captain([T.Fairy, T.Steel, T.Dragon])),
    ).toBe(15);
  });

  it('tera disabled reverts a captain row to base', () => {
    expect(
      getEntryPoints(season({ teraEnabled: false }), sp('A', 9, 'DEFAULT', 16), captain([T.Fairy])),
    ).toBe(9);
  });

  it('forced-type captain never pays extra', () => {
    const s = season({ teraExtraTypeCost: 5, teraCostMode: 'FLAT_ADD', teraCostValue: 2 });
    expect(getEntryPoints(s, sp('Ogerpon-Wellspring', 14), captain([T.Water]))).toBe(16);
  });

  it('no season means base price', () => {
    expect(getEntryPoints(undefined, sp('A', 9, 'DEFAULT', 16), captain([T.Fairy]))).toBe(9);
  });
});

describe('getCaptainViolations', () => {
  const row = (id: number, types: { name: string }[] = [T.Fairy]) => ({
    id,
    isActive: true,
    isTeraCaptain: true,
    teraTypes: types,
  });

  it('clean captain has no violations', () => {
    const r = row(1);
    expect(getCaptainViolations(season(), sp('A', 9), r, [r])).toEqual([]);
  });

  it('ineligible after a rule change is one message', () => {
    const r = row(1);
    expect(getCaptainViolations(season(), sp('A', 9, 'BANNED'), r, [r])).toHaveLength(1);
  });

  it('3 captains with cap 2 flags only the highest-id row', () => {
    const rows = [row(7), row(3), row(5)];
    const s = season({ teraMaxCaptains: 2 });
    expect(getCaptainViolations(s, sp('A', 9), rows[0], rows)).toHaveLength(1);
    expect(getCaptainViolations(s, sp('A', 9), rows[1], rows)).toEqual([]);
    expect(getCaptainViolations(s, sp('A', 9), rows[2], rows)).toEqual([]);
  });

  it('a banned type is flagged', () => {
    const r = row(1);
    const v = getCaptainViolations(season({ teraBannedTypes: [T.Fairy] }), sp('A', 9), r, [r]);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatch(/banned/);
  });

  it('a forced-type mismatch is flagged', () => {
    const r = row(1, [T.Fire]);
    const v = getCaptainViolations(season(), sp('Ogerpon-Wellspring', 14), r, [r]);
    expect(v).toEqual(['Must tera into Water only.']);
  });

  it('too many types is flagged', () => {
    const r = row(1, [T.Fairy, T.Steel]);
    expect(getCaptainViolations(season(), sp('A', 9), r, [r])).toHaveLength(1);
  });

  it('non-captains are never flagged', () => {
    expect(
      getCaptainViolations(season(), sp('A', 9, 'BANNED'), { id: 1, isTeraCaptain: false }, []),
    ).toEqual([]);
  });
});

describe('sortTeraTypes', () => {
  it('orders by the standard type order with Stellar last', () => {
    expect(sortTeraTypes([T.Stellar, T.Fairy, T.Fire, T.Grass]).map((t) => t.name)).toEqual([
      'Fire',
      'Grass',
      'Fairy',
      'Stellar',
    ]);
  });
});

describe('getTeraDisplay', () => {
  const ALL_18 = [
    'Normal',
    'Fire',
    'Water',
    'Electric',
    'Grass',
    'Ice',
    'Fighting',
    'Poison',
    'Ground',
    'Flying',
    'Psychic',
    'Bug',
    'Rock',
    'Ghost',
    'Dragon',
    'Dark',
    'Steel',
    'Fairy',
  ].map((name, i) => ({ id: i + 1, name }));
  const names = (d: ReturnType<typeof getTeraDisplay>) =>
    d.kind === 'icons' ? d.icons.map((t) => t.name) : d.kind;

  it('shows a single type as one icon', () => {
    expect(getTeraDisplay([T.Fire], [])).toEqual({ kind: 'icons', icons: [T.Fire], overflow: 0 });
  });

  it('sorts types into the standard order', () => {
    expect(names(getTeraDisplay([T.Water, T.Fire], []))).toEqual(['Fire', 'Water']);
  });

  it('shows four types as four icons with no overflow', () => {
    const d = getTeraDisplay([T.Steel, T.Fire, T.Water, T.Grass], []);
    expect(d).toEqual({ kind: 'icons', icons: [T.Fire, T.Water, T.Grass, T.Steel], overflow: 0 });
  });

  it('shows three icons and the overflow count for five types', () => {
    const d = getTeraDisplay([T.Fire, T.Water, T.Grass, T.Steel, T.Fairy], []);
    expect(d).toEqual({ kind: 'icons', icons: [T.Fire, T.Water, T.Grass], overflow: 2 });
  });

  it('overflows 17 types when nothing is banned', () => {
    const d = getTeraDisplay(ALL_18.slice(0, 17), null);
    expect(d.kind).toBe('icons');
    if (d.kind === 'icons') {
      expect(d.icons.map((t) => t.name)).toEqual(['Normal', 'Fire', 'Water']);
      expect(d.overflow).toBe(14);
    }
  });

  it('collapses all 18 standard types to any', () => {
    expect(getTeraDisplay(ALL_18, [])).toEqual({ kind: 'any' });
  });

  it('collapses all 19 types (with Stellar) to any', () => {
    expect(getTeraDisplay([...ALL_18, T.Stellar], [])).toEqual({ kind: 'any' });
  });

  it('treats every allowed type as any when the missing one is banned', () => {
    expect(getTeraDisplay(ALL_18.slice(0, 17), [{ name: 'Fairy' }])).toEqual({ kind: 'any' });
  });

  it('puts Stellar last', () => {
    expect(names(getTeraDisplay([T.Stellar, T.Fire], []))).toEqual(['Fire', 'Stellar']);
  });

  it('compares names case-insensitively for the any check', () => {
    const mixed = ALL_18.map((t, i) => ({
      ...t,
      name: i % 2 === 0 ? t.name.toLowerCase() : t.name.toUpperCase(),
    }));
    expect(getTeraDisplay(mixed, [{ name: 'FAIRY' }])).toEqual({ kind: 'any' });
    expect(getTeraDisplay(ALL_18.slice(0, 17), [{ name: 'fairy' }])).toEqual({ kind: 'any' });
  });

  it('shows any for an empty, null or undefined list', () => {
    expect(getTeraDisplay([], [])).toEqual({ kind: 'any' });
    expect(getTeraDisplay(null, [])).toEqual({ kind: 'any' });
    expect(getTeraDisplay(undefined, undefined)).toEqual({ kind: 'any' });
  });

  it('never overflows with a large maxIcons', () => {
    const d = getTeraDisplay(ALL_18.slice(0, 17), [], 99);
    expect(d.kind === 'icons' && d.icons.length).toBe(17);
    expect(d.kind === 'icons' && d.overflow).toBe(0);
  });
});
