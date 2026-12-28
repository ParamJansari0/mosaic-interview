import { z } from 'zod';
import { csv, escapeLike } from './query.js';

describe('csv', () => {
  const schema = csv(z.string());

  it.each([
    ['a,b', ['a', 'b']],
    [
      ['a', 'b,c'],
      ['a', 'b', 'c'],
    ],
    [' a , ,b ', ['a', 'b']],
    [undefined, undefined],
  ])('parses %j', (input, expected) => {
    expect(schema.parse(input)).toEqual(expected);
  });

  it('rejects an empty filter instead of ignoring it', () => {
    expect(schema.safeParse('').success).toBe(false);
  });
});

it('escapeLike escapes wildcards and backslashes', () => {
  expect(escapeLike('50%_a\\b')).toBe('50\\%\\_a\\\\b');
});
