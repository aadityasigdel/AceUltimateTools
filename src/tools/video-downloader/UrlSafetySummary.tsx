import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import type { UrlSafetyAssessment, UrlSafetyFinding } from '../../utils/urlSafety';

const findingMessages: Record<UrlSafetyFinding, string> = {
  'plain-http': 'Uses HTTP, so the connection is not encrypted.',
  'embedded-credentials': 'Contains a username or password in the URL.',
  'ip-address': 'Uses an IP address instead of a named website domain.',
  'punycode-host': 'Uses an encoded domain that can disguise similar-looking characters.',
  'brand-lookalike': 'Mentions a known company but does not match its listed official domain.',
  'shortened-url': 'Shortened link: its destination has not been resolved or checked.',
  'unusual-port': 'Uses a non-standard web port.',
  'direct-download': 'Links directly to an executable or app file; its contents are not scanned.',
};

interface UrlSafetySummaryProps {
  assessment: UrlSafetyAssessment;
  announce?: boolean;
}

export default function UrlSafetySummary({ assessment, announce = false }: UrlSafetySummaryProps) {
  const Icon =
    assessment.status === 'official-match'
      ? ShieldCheck
      : assessment.status === 'caution'
        ? ShieldAlert
        : ShieldQuestion;
  const title =
    assessment.status === 'official-match'
      ? `Known official domain match: ${assessment.officialBrand}`
      : assessment.status === 'caution'
        ? 'Caution: URL warning indicators found'
        : 'No obvious URL warning indicators found';

  return (
    <section
      className={`url-safety-panel url-safety-${assessment.status}`}
      aria-label="Local URL safety check"
      aria-live={announce ? 'polite' : undefined}
    >
      <div className="url-safety-heading">
        <Icon size={20} aria-hidden="true" />
        <h3>{title}</h3>
      </div>
      <p className="url-safety-host">
        Domain checked: <code>{assessment.hostname}</code>
      </p>
      {assessment.officialBrand && (
        <p>
          This domain matches a small built-in list for {assessment.officialBrand}. A domain match
          does not verify the page, account, or content.
        </p>
      )}
      {assessment.findings.length > 0 && (
        <ul>
          {assessment.findings.map((finding) => (
            <li key={finding}>{findingMessages[finding]}</li>
          ))}
        </ul>
      )}
      <p className="url-safety-limit">
        Local URL heuristics only: no antivirus scan, live reputation lookup, redirect expansion, or
        destination-page inspection is performed. “No obvious warnings” is not a safety guarantee.
      </p>
    </section>
  );
}
