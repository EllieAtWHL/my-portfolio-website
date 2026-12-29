import { loadFlagImage, twemojiCode } from '../flag';

describe('twemojiCode', () => {
  it('names a regional-indicator flag by its code points', () => {
    expect(twemojiCode('🇯🇵')).toBe('1f1ef-1f1f5');
  });

  it('names a tag-sequence flag (England) by all its code points', () => {
    expect(twemojiCode('🏴󠁧󠁢󠁥󠁮󠁧󠁿')).toBe('1f3f4-e0067-e0062-e0065-e006e-e0067-e007f');
  });

  it('drops the FE0F variation selector, as Twemoji file names do', () => {
    expect(twemojiCode('\u2764\ufe0f')).toBe('2764');
  });
});

describe('loadFlagImage', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  function mockFetch(response: Partial<Response> | Error) {
    const fetchMock = jest.fn(() =>
      response instanceof Error ? Promise.reject(response) : Promise.resolve(response as Response)
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('fetches the Twemoji SVG and returns it as a data URI, then serves it from memory', async () => {
    const fetchMock = mockFetch({ ok: true, text: () => Promise.resolve('<svg xmlns="http://www.w3.org/2000/svg"/>') });
    const first = await loadFlagImage('🇳🇿');
    expect(first).toBe(
      `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')}`
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f1f3-1f1ff.svg',
      expect.objectContaining({ signal: expect.anything() })
    );
    expect(await loadFlagImage('🇳🇿')).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null, rather than failing the card, when the fetch fails', async () => {
    mockFetch(new Error('network down'));
    expect(await loadFlagImage('🇫🇷')).toBeNull();
  });

  it('returns null for a missing flag or a response that isn’t an SVG', async () => {
    mockFetch({ ok: false, text: () => Promise.resolve('Not found') });
    expect(await loadFlagImage('🇩🇪')).toBeNull();
    mockFetch({ ok: true, text: () => Promise.resolve('<html>error</html>') });
    expect(await loadFlagImage('🇩🇰')).toBeNull();
  });
});
