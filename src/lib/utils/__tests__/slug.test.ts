import { slugify } from '../slug';

const SLUG_RULE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe('slugify', () => {
  it('lowercases and hyphenates words', () => {
    expect(slugify('Twerton Park')).toBe('twerton-park');
  });

  it('drops apostrophes, straight and curly, rather than splitting on them', () => {
    expect(slugify("St Andrew's Stadium")).toBe('st-andrews-stadium');
    expect(slugify('St Andrew\u2019s')).toBe('st-andrews');
  });

  it('strips accents', () => {
    expect(slugify('Estadio Jesús Navas')).toBe('estadio-jesus-navas');
    expect(slugify('Stade Gérard Houllier Ø')).toBe('stade-gerard-houllier');
  });

  it('turns & into "and"', () => {
    expect(slugify('Brighton & Hove')).toBe('brighton-and-hove');
    expect(slugify('Brighton&Hove')).toBe('brighton-and-hove');
  });

  it('turns other punctuation into single hyphens', () => {
    expect(slugify('Kingsmeadow (Cherry Red Records Stadium)')).toBe('kingsmeadow-cherry-red-records-stadium');
    expect(slugify('Hive Stadium, London.')).toBe('hive-stadium-london');
  });

  it('collapses repeated hyphens and trims them from the ends', () => {
    expect(slugify('  --Brisbane -- Road--  ')).toBe('brisbane-road');
    expect(slugify('Field 2 / Pitch 3')).toBe('field-2-pitch-3');
  });

  it('gives an empty string when nothing is left', () => {
    expect(slugify('')).toBe('');
    expect(slugify(' - ! ')).toBe('');
  });

  it('always matches the admin services slug rule when not empty', () => {
    ["St Andrew's", 'Estadio Jesús Navas', 'A & B -- C', '¡Olé! Stadium 2'].forEach((name) => {
      expect(slugify(name)).toMatch(SLUG_RULE);
    });
  });
});
