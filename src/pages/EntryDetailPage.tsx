import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Globe,
  KeyRound,
  Pencil,
  Star,
  StickyNote,
  Trash2,
  User,
  Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SecretField } from '@/components/SecretField';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { useClipboard } from '@/hooks/useClipboard';
import { hostFromUrl } from '@/vault/entries';

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof User;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-400">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">{label}</p>
        {children}
      </div>
    </div>
  );
}

export function EntryDetailPage({ id }: { id: string }) {
  const { entries, toggleFavorite, deleteEntry } = useVault();
  const { navigate, goBack } = useRouter();
  const { copy } = useClipboard();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const entry = useMemo(() => entries.find((e) => e.id === id), [entries, id]);

  if (!entry) {
    return (
      <div className="flex flex-col gap-4 py-16 text-center">
        <p className="text-zinc-400">This entry no longer exists.</p>
        <div>
          <Button variant="secondary" onClick={goBack}>
            Back to vault
          </Button>
        </div>
      </div>
    );
  }

  const isLogin = entry.type === 'login';
  const host = isLogin && entry.url ? hostFromUrl(entry.url) : null;
  const safeUrl = isLogin && entry.url ? (entry.url.startsWith('http') ? entry.url : `https://${entry.url}`) : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Vault
        </button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate({ name: 'edit', id: entry.id })}>
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </Button>
        </div>
      </header>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col gap-6"
      >
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-vault-accent/10 text-vault-accent">
            {isLogin ? (
              <Globe className="h-6 w-6" aria-hidden />
            ) : (
              <StickyNote className="h-6 w-6" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold tracking-tight text-white">
                {entry.title}
              </h1>
              {entry.favorite && (
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-label="Favorite" />
              )}
            </div>
            {host && (
              <p className="mt-0.5 text-sm text-zinc-500">{host}</p>
            )}
            {entry.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-medium text-zinc-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => toggleFavorite(entry.id)}
            aria-pressed={entry.favorite}
            aria-label={entry.favorite ? 'Remove from favorites' : 'Add to favorites'}
            className="rounded-lg border border-vault-border p-2 text-zinc-400 transition hover:text-amber-400"
          >
            <Star
              className={`h-4 w-4 ${entry.favorite ? 'fill-amber-400 text-amber-400' : ''}`}
              aria-hidden
            />
          </button>
        </div>

        <Card>
          <Card.Body className="divide-y divide-vault-border">
            {isLogin ? (
              <>
                <DetailRow icon={User} label="Username">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-zinc-200">
                      {entry.username || <span className="text-zinc-600">Not set</span>}
                    </span>
                    {entry.username && (
                      <button
                        type="button"
                        onClick={() => void copy(entry.username, 'username')}
                        className="shrink-0 text-xs font-medium text-vault-accent hover:underline"
                      >
                        Copy
                      </button>
                    )}
                  </div>
                </DetailRow>
                {entry.email && (
                  <DetailRow icon={Mail} label="Email">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm text-zinc-200">{entry.email}</span>
                      <button
                        type="button"
                        onClick={() => void copy(entry.email, 'text')}
                        className="shrink-0 text-xs font-medium text-vault-accent hover:underline"
                      >
                        Copy
                      </button>
                    </div>
                  </DetailRow>
                )}
                <DetailRow icon={KeyRound} label="Password">
                  <SecretField value={entry.password} label="Password" />
                </DetailRow>
                {entry.url && (
                  <DetailRow icon={ExternalLink} label="Website">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm text-zinc-200">{host ?? entry.url}</span>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="shrink-0 text-xs font-medium text-vault-accent hover:underline"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  </DetailRow>
                )}
              </>
            ) : (
              <DetailRow icon={StickyNote} label="Note">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
                  {entry.content || <span className="text-zinc-600">No content</span>}
                </p>
              </DetailRow>
            )}

            {isLogin && entry.customFields.length > 0 && (
              <>
                <div className="my-1 border-t border-vault-border pt-1" />
                {entry.customFields.map((field) =>
                  field.sensitive ? (
                    <SecretField
                      key={field.id}
                      value={field.value}
                      label={field.label}
                      target="text"
                      className="py-3"
                    />
                  ) : (
                    <DetailRow key={field.id} icon={KeyRound} label={field.label}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-zinc-200">
                          {field.value || <span className="text-zinc-600">Not set</span>}
                        </span>
                        {field.value && (
                          <button
                            type="button"
                            onClick={() => void copy(field.value, 'text')}
                            className="shrink-0 text-xs font-medium text-vault-accent hover:underline"
                          >
                            Copy
                          </button>
                        )}
                      </div>
                    </DetailRow>
                  ),
                )}
              </>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-[11px] text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" aria-hidden />
                Added {new Date(entry.createdAt).toLocaleDateString()}
              </span>
              <span>Updated {new Date(entry.updatedAt).toLocaleDateString()}</span>
            </div>
          </Card.Body>
        </Card>
      </motion.section>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteEntry(entry.id);
          setConfirmDelete(false);
          navigate({ name: 'vault', filter: 'all' });
        }}
        title="Delete this entry?"
        description={`"${entry.title}" will be permanently removed from the encrypted vault. This cannot be undone.`}
        confirmLabel="Delete entry"
        danger
      />
    </div>
  );
}
