import { describe, expect, test } from 'bun:test';
import { clock, count, day, length, pick, plain, signed, standIn, folded } from './words';

describe('words', () => {
  test('time reads the way people say it', () => {
    expect(clock(187_400)).toBe('3:07');
    expect(clock(3_729_000)).toBe('1:02:09');
    expect(length(7_500_000)).toBe('2 hr 5 min');
    expect(length(3_600_000)).toBe('1 hr');
    expect(count(1234567)).toBe('1,234,567');
  });

  test('a date names its year only when it is another one', () => {
    const now = new Date(2026, 5, 1);
    expect(day('2026-12-27', now)).toBe('27 Dec');
    expect(day('2019-02', now)).toBe('Feb 2019');
    expect(day('1999', now)).toBe('1999');
    expect(day(null, now)).toBe('');
  });

  test('descriptions lose their markup and nothing else', () => {
    expect(plain('Rock &amp; <a href="x">roll</a>&#39;s best<br>1 < 2')).toBe("Rock & roll's best\n1 < 2");
  });

  test('a picture is as small as will do', () => {
    const images = [640, 300, 64].map((w) => ({ url: `${w}`, width: w, height: w }));
    expect(pick(images, 200)).toBe('300');
    expect(pick(images, 900)).toBe('640');
    expect(pick([], 1)).toBeNull();
  });

  test('a name is found without its accents or capitals', () => {
    expect(folded('Björk')).toBe('bjork');
  });

  test('a notice is signed once', () => {
    expect(signed({ text: '2022 Ninja Tune', type: 'P' })).toBe('℗ 2022 Ninja Tune');
    expect(signed({ text: '(C) 2022 Ninja Tune', type: 'C' })).toBe('(C) 2022 Ninja Tune');
  });

  test('a song only the player knows still has a menu', () => {
    const now = { uri: 'spotify:track:abc', title: 'Otomo', artists: [], duration: 1000, episode: false };
    expect(standIn(now)).toMatchObject({ type: 'track', id: 'abc', name: 'Otomo', is_local: false });
    expect(standIn({ ...now, uri: 'spotify:episode:abc', episode: true }).type).toBe('episode');
  });
});
