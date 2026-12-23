import nextConfig from '../../next.config';

// Guards the CSP entries third-party integrations need but that can't fail
// visibly in dev or in Playwright (both run on localhost, where the contact
// form skips reCAPTCHA and simulates submission). WEB-242: the WEB-70 CSP
// silently blocked reCAPTCHA and the form's POST to Salesforce in production
// for three months, so no contact form message got through.
type Config = typeof nextConfig;
type HeaderRule = Awaited<ReturnType<NonNullable<Config['headers']>>>[number];

const isLocalhostCondition = (conditions: HeaderRule['has']) =>
  conditions?.some((c) => c.type === 'host' && c.value === 'localhost') ?? false;

// The site-wide rule production visitors get: the one for any host but localhost.
async function siteWideRule(config: Config = nextConfig, localhost = false): Promise<HeaderRule> {
  const rules = await config.headers!();
  const rule = rules.find(
    (r) =>
      r.source === '/(.*)' && (localhost ? isLocalhostCondition(r.has) : isLocalhostCondition(r.missing))
  );
  if (!rule) throw new Error(`No site-wide header rule for ${localhost ? 'localhost' : 'other hosts'}`);
  return rule;
}

async function cspDirectives(config: Config = nextConfig, localhost = false): Promise<Map<string, string[]>> {
  const rule = await siteWideRule(config, localhost);
  const csp = rule.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';

  return new Map(
    csp
      .split(';')
      .map((directive) => directive.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...sources]) => [name, sources])
  );
}

describe('Content-Security-Policy', () => {
  it('lets Google reCAPTCHA load its script and widget iframe (contact form)', async () => {
    const csp = await cspDirectives();

    expect(csp.get('script-src')).toEqual(
      expect.arrayContaining(['https://www.google.com/recaptcha/', 'https://www.gstatic.com/recaptcha/'])
    );
    expect(csp.get('frame-src')).toEqual(
      expect.arrayContaining(['https://www.google.com/recaptcha/', 'https://recaptcha.google.com/recaptcha/'])
    );
  });

  it('lets the contact form post to Salesforce Web-to-Lead, and nowhere else off-site', async () => {
    const csp = await cspDirectives();

    expect(csp.get('form-action')).toEqual(["'self'", 'https://webto.salesforce.com']);
  });

  it('lets talk pages embed Google Slides, and only its presentations (WEB-304)', async () => {
    const csp = await cspDirectives();

    expect(csp.get('frame-src')).toContain('https://docs.google.com/presentation/');
    expect(csp.get('frame-src')).not.toContain('https://docs.google.com');
  });

  describe('upgrade-insecure-requests (WEB-343)', () => {
    // next.config.ts reads NODE_ENV when it loads, so load a production copy.
    function loadProductionConfig(): Config {
      const env = process.env as Record<string, string | undefined>;
      const original = env.NODE_ENV;
      env.NODE_ENV = 'production';
      try {
        let config: Config | undefined;
        jest.isolateModules(() => {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          config = require('../../next.config').default;
        });
        return config!;
      } finally {
        env.NODE_ENV = original;
      }
    }

    it('is sent in production to every host but localhost', async () => {
      const csp = await cspDirectives(loadProductionConfig());

      expect(csp.has('upgrade-insecure-requests')).toBe(true);
    });

    it('is never sent to localhost, where WebKit would upgrade the CI server to https and fail', async () => {
      const csp = await cspDirectives(loadProductionConfig(), true);

      expect(csp.has('upgrade-insecure-requests')).toBe(false);
    });

    it('is not sent by the dev server', async () => {
      expect((await cspDirectives()).has('upgrade-insecure-requests')).toBe(false);
    });

    it('localhost gets the same headers and CSP otherwise', async () => {
      const config = loadProductionConfig();
      const other = await siteWideRule(config);
      const local = await siteWideRule(config, true);
      const strip = (rule: HeaderRule) =>
        rule.headers.map((h) =>
          h.key === 'Content-Security-Policy'
            ? { ...h, value: h.value.replace(/; upgrade-insecure-requests$/, '') }
            : h
        );

      expect(strip(local)).toEqual(strip(other));
      expect(other.headers.map((h) => h.key)).toContain('Strict-Transport-Security');
    });
  });
});
