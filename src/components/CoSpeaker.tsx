import { CO_SPEAKER_PROFILES } from '@/lib/speaking';

/** A talk's co-speaker, linked to their profile when `CO_SPEAKER_PROFILES` has one (WEB-311). */
export function CoSpeaker({ name }: { name: string }) {
  const href = CO_SPEAKER_PROFILES[name];
  if (!href) return <>{name}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="highlight-link">
      {name}
    </a>
  );
}
