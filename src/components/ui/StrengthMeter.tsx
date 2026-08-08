import { analyzePassword, type StrengthLabel } from '@/crypto/strength';

const LABEL_TONE: Record<StrengthLabel, { text: string; bar: string; label: string }> = {
  weak: { text: 'text-rose-400', bar: 'bg-rose-500', label: 'Weak' },
  fair: { text: 'text-amber-400', bar: 'bg-amber-500', label: 'Fair' },
  good: { text: 'text-sky-400', bar: 'bg-sky-500', label: 'Good' },
  strong: { text: 'text-emerald-400', bar: 'bg-emerald-500', label: 'Strong' },
};

const WIDTH: Record<StrengthLabel, string> = {
  weak: 'w-1/4',
  fair: 'w-2/4',
  good: 'w-3/4',
  strong: 'w-full',
};

/** Live strength meter for password inputs. Analysis is fully local. */
export function StrengthMeter({ password }: { password: string }) {
  if (!password) {
    return (
      <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800" />
    );
  }
  const result = analyzePassword(password);
  const tone = LABEL_TONE[result.label];

  return (
    <div className="mt-2">
      <div
        role="meter"
        aria-valuenow={result.score}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-label={`Password strength: ${tone.label}`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800"
      >
        <div className={`h-full ${WIDTH[result.label]} ${tone.bar} transition-all duration-300`} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className={`text-xs font-medium ${tone.text}`}>
          {tone.label}
          <span className="ml-2 font-normal text-zinc-500">
            ~{Math.round(result.entropyBits)} bits estimated entropy
          </span>
        </p>
      </div>
    </div>
  );
}
