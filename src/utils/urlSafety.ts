export type UrlSafetyFinding =
  | 'plain-http'
  | 'embedded-credentials'
  | 'ip-address'
  | 'punycode-host'
  | 'brand-lookalike'
  | 'shortened-url'
  | 'unusual-port'
  | 'direct-download';

export interface UrlSafetyAssessment {
  hostname: string;
  status: 'official-match' | 'unverified' | 'caution';
  officialBrand?: string;
  findings: UrlSafetyFinding[];
}

const officialDomains = [
  { brand: 'Roblox', domains: ['roblox.com'] },
  {
    brand: 'Sony / PlayStation',
    domains: ['sony.com', 'playstation.com'],
    terms: ['sony', 'playstation'],
  },
  {
    brand: 'Microsoft / Xbox',
    domains: ['microsoft.com', 'xbox.com'],
    terms: ['microsoft', 'xbox'],
  },
  { brand: 'Apple', domains: ['apple.com'] },
  {
    brand: 'Google / YouTube',
    domains: ['google.com', 'youtube.com', 'youtu.be'],
    terms: ['google', 'youtube'],
  },
  { brand: 'TikTok', domains: ['tiktok.com'], terms: ['tiktok'] },
  { brand: 'Instagram', domains: ['instagram.com'], terms: ['instagram'] },
  { brand: 'Amazon', domains: ['amazon.com'] },
  { brand: 'Nintendo', domains: ['nintendo.com'] },
];

const shortenedDomains = new Set([
  'bit.ly',
  'buff.ly',
  'cutt.ly',
  'goo.gl',
  'is.gd',
  'lnkd.in',
  'ow.ly',
  'rb.gy',
  'rebrand.ly',
  'short.io',
  'shorturl.at',
  't.co',
  'tiny.cc',
  'tinyurl.com',
  'vm.tiktok.com',
]);

const directDownloadExtension = /\.(?:apk|bat|cmd|dmg|exe|jar|msi|ps1|scr)$/i;

function isWithinDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isIpAddress(hostname: string): boolean {
  const unwrapped = hostname.replace(/^\[|\]$/g, '');
  if (unwrapped.includes(':')) return true;
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(unwrapped)) return false;
  return unwrapped.split('.').every((part) => Number(part) <= 255);
}

export function assessUrlSafety(value: string): UrlSafetyAssessment | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  const officialSite = officialDomains.find((entry) =>
    entry.domains.some((domain) => isWithinDomain(hostname, domain)),
  );
  const findings = new Set<UrlSafetyFinding>();

  if (url.protocol === 'http:') findings.add('plain-http');
  if (url.username || url.password) findings.add('embedded-credentials');
  if (isIpAddress(hostname)) findings.add('ip-address');
  if (hostname.split('.').some((label) => label.startsWith('xn--'))) {
    findings.add('punycode-host');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    findings.add('unusual-port');
  }
  if ([...shortenedDomains].some((domain) => isWithinDomain(hostname, domain))) {
    findings.add('shortened-url');
  }
  if (directDownloadExtension.test(url.pathname)) findings.add('direct-download');

  const labels = hostname.split('.');
  const resemblesUnmatchedBrand = officialDomains.some(
    (entry) =>
      !entry.domains.some((domain) => isWithinDomain(hostname, domain)) &&
      labels.some((label) => {
        const normalizedLabel = label.replace(/[^a-z0-9]/g, '');
        const terms = entry.terms ?? [entry.brand];
        return terms.some((term) =>
          normalizedLabel.includes(term.toLowerCase().replace(/[^a-z0-9]/g, '')),
        );
      }),
  );
  if (resemblesUnmatchedBrand) findings.add('brand-lookalike');

  const resultFindings = [...findings];
  return {
    hostname,
    status: resultFindings.length ? 'caution' : officialSite ? 'official-match' : 'unverified',
    officialBrand: officialSite?.brand,
    findings: resultFindings,
  };
}
