import { describe, expect, it } from 'vitest';
import { assessUrlSafety } from '../../src/utils/urlSafety';

describe('local URL safety assessment', () => {
  it('recognizes exact official-domain matches and their subdomains', () => {
    expect(assessUrlSafety('https://www.roblox.com/login')).toMatchObject({
      hostname: 'www.roblox.com',
      status: 'official-match',
      officialBrand: 'Roblox',
      findings: [],
    });
    expect(assessUrlSafety('https://account.sony.com/')).toMatchObject({
      status: 'official-match',
      officialBrand: 'Sony / PlayStation',
    });
    expect(assessUrlSafety('https://www.tiktok.com/@creator/video/1')).toMatchObject({
      status: 'official-match',
      officialBrand: 'TikTok',
    });
  });

  it('flags brand-like domains that are not on the official-domain list', () => {
    expect(assessUrlSafety('https://roblox-login.example/sign-in')).toMatchObject({
      status: 'caution',
      findings: ['brand-lookalike'],
    });
    expect(assessUrlSafety('https://www.roblox.com.attacker.example/')).toMatchObject({
      status: 'caution',
      findings: ['brand-lookalike'],
    });
  });

  it('does not resolve shortened links and reports their destination as unknown', () => {
    expect(assessUrlSafety('https://bit.ly/example')).toMatchObject({
      status: 'caution',
      findings: ['shortened-url'],
    });
    expect(assessUrlSafety('https://vm.tiktok.com/example')).toMatchObject({
      status: 'caution',
      officialBrand: 'TikTok',
      findings: ['shortened-url'],
    });
  });

  it('reports insecure, credential-bearing, IP, non-standard port, and executable URLs', () => {
    expect(assessUrlSafety('http://192.0.2.1:8080/download.exe')).toMatchObject({
      status: 'caution',
      findings: ['plain-http', 'ip-address', 'unusual-port', 'direct-download'],
    });
    expect(assessUrlSafety('https://user:pass@example.com/app.apk')?.findings).toEqual([
      'embedded-credentials',
      'direct-download',
    ]);
  });

  it('flags punycode hostnames and leaves unrelated HTTPS domains unverified', () => {
    expect(assessUrlSafety('https://xn--r8jz45g.xn--zckzah/')).toMatchObject({
      status: 'caution',
      findings: ['punycode-host'],
    });
    expect(assessUrlSafety('https://example.com/')).toMatchObject({
      status: 'unverified',
      findings: [],
    });
  });

  it('rejects malformed, relative, and non-HTTP URLs', () => {
    expect(assessUrlSafety('not a URL')).toBeNull();
    expect(assessUrlSafety('/relative/path')).toBeNull();
    expect(assessUrlSafety('javascript:alert(1)')).toBeNull();
  });
});
