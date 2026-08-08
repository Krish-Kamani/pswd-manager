import { useCallback, useMemo, useState } from 'react';
import { Check, Copy, Dices, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StrengthMeter } from '@/components/ui/StrengthMeter';
import { useVault } from '@/hooks/useVault';
import { useClipboard } from '@/hooks/useClipboard';
import { generatePassword, type GeneratorOptions } from '@/crypto/passwordGenerator';

const TOGGLES: Array<{ key: keyof GeneratorOptions; label: string }> = [
  { key: 'uppercase', label: 'Uppercase (A-Z)' },
  { key: 'lowercase', label: 'Lowercase (a-z)' },
  { key: 'numbers', label: 'Numbers (0-9)' },
  { key: 'symbols', label: 'Symbols (!@#...)' },
  { key: 'excludeAmbiguous', label: 'Exclude ambiguous (Il1O0)' },
];

export function GeneratorPage() {
  const { preferences, updatePreferences } = useVault();
  const { copy } = useClipboard();
  const options = preferences.generator;

  const [password, setPassword] = useState(() => generatePassword(options));
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback(() => {
    setPassword(generatePassword(options));
  }, [options]);

  const setOption = (patch: Partial<GeneratorOptions>) => {
    updatePreferences({ generator: { ...options, ...patch } });
  };

  const selectedClasses = useMemo(
    () => [options.uppercase, options.lowercase, options.numbers, options.symbols].filter(Boolean).length,
    [options],
  );

  const toggleClass = (key: keyof GeneratorOptions) => {
    if (key === 'excludeAmbiguous') {
      setOption({ excludeAmbiguous: !options.excludeAmbiguous });
      return;
    }
    const nextValue = !options[key];
    // Keep at least one character class enabled so generation always works.
    if (!nextValue && selectedClasses === 1) return;
    setOption({ [key]: nextValue } as Partial<GeneratorOptions>);
  };

  const handleCopy = async () => {
    await copy(password, 'password');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Password generator
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Strong, random passwords generated locally with a CSPRNG. Nothing is saved.
        </p>
      </header>

      <Card>
        <Card.Body className="flex flex-col gap-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                Generated password
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={regenerate} aria-label="Regenerate password">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  Regenerate
                </Button>
                <Button size="sm" onClick={() => void handleCopy()}>
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            <code
              aria-label="Generated password"
              className="block w-full select-all overflow-x-auto rounded-xl border border-vault-border bg-vault-bg px-4 py-3.5 text-lg font-mono tracking-wide text-vault-accent"
            >
              {password}
            </code>
            <div className="mt-3">
              <StrengthMeter password={password} />
            </div>
            <p className="mt-2 text-xs text-zinc-600">
              Entropy depends on length and enabled classes. Longer is better: a 20-character
              mixed password is impractical to brute-force.
            </p>
          </div>

          <div className="grid gap-4 border-t border-vault-border pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="generator-length" className="label">
                Length: {options.length}
              </label>
              <input
                id="generator-length"
                type="range"
                min={8}
                max={64}
                value={options.length}
                onChange={(e) => setOption({ length: Number(e.target.value) })}
                className="w-full accent-vault-accent"
              />
              <div className="flex justify-between text-[10px] text-zinc-600">
                <span>8</span>
                <span>64</span>
              </div>
            </div>

            <fieldset>
              <legend className="label">Character sets</legend>
              <div className="flex flex-col gap-2">
                {TOGGLES.map((t) => (
                  <label
                    key={t.key}
                    className={`flex cursor-pointer items-center gap-2.5 text-sm transition-colors ${
                      options[t.key] ? 'text-zinc-200' : 'text-zinc-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(options[t.key])}
                      onChange={() => toggleClass(t.key)}
                      className="h-4 w-4 rounded border-vault-border accent-vault-accent"
                    />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="border-t border-vault-border pt-4">
            <p className="text-xs leading-relaxed text-zinc-600">
              Tip: use a unique password per site. Store this password in a vault entry via the
              generator button on the new-login form.
            </p>
          </div>
        </Card.Body>
      </Card>

      <div className="flex justify-end">
        <Button variant="secondary" onClick={() => void handleCopy()}>
          <Dices className="h-4 w-4" aria-hidden />
          Copy to clipboard
        </Button>
      </div>
    </div>
  );
}
