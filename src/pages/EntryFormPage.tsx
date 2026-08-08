import { useMemo, useState } from 'react';
import { ArrowLeft, Dices, Plus, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { TextArea } from '@/components/ui/TextArea';
import { PasswordField } from '@/components/ui/PasswordField';
import { StrengthMeter } from '@/components/ui/StrengthMeter';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { createLoginEntry, createSecureNoteEntry, generateId } from '@/vault/entries';
import { generatePassword } from '@/crypto/passwordGenerator';
import type { CustomField, LoginEntry, SecureNoteEntry, VaultEntry } from '@/types';

interface EditableLogin {
  title: string;
  username: string;
  email: string;
  password: string;
  url: string;
  notes: string;
  tags: string;
  favorite: boolean;
  customFields: CustomField[];
}

interface EditableNote {
  title: string;
  content: string;
  tags: string;
  favorite: boolean;
}

function emptyCustomField(): CustomField {
  return {
    id: generateId(),
    label: '',
    value: '',
    sensitive: false,
  };
}

function loginFromEntry(entry: Extract<VaultEntry, { type: 'login' }>): EditableLogin {
  return {
    title: entry.title,
    username: entry.username,
    email: entry.email,
    password: entry.password,
    url: entry.url,
    notes: entry.notes,
    tags: entry.tags.join(', '),
    favorite: entry.favorite,
    customFields: entry.customFields,
  };
}

function noteFromEntry(entry: Extract<VaultEntry, { type: 'secure_note' }>): EditableNote {
  return {
    title: entry.title,
    content: entry.content,
    tags: entry.tags.join(', '),
    favorite: entry.favorite,
  };
}

export function EntryFormPage({ mode }: { mode: { kind: 'new'; type: 'login' | 'secure_note' } | { kind: 'edit'; id: string } }) {
  const { entries, addEntry, updateEntry } = useVault();
  const { navigate, goBack } = useRouter();

  const editing = useMemo(() => {
    if (mode.kind !== 'edit') return null;
    return entries.find((e) => e.id === mode.id) ?? null;
  }, [mode, entries]);

  const isLogin = mode.kind === 'new' ? mode.type === 'login' : editing?.type === 'login';
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<EditableLogin | EditableNote>(() => {
    if (mode.kind === 'edit' && editing) {
      return editing.type === 'login' ? loginFromEntry(editing) : noteFromEntry(editing);
    }
    if (mode.kind === 'new' && mode.type === 'login') {
      return {
        title: '',
        username: '',
        email: '',
        password: '',
        url: '',
        notes: '',
        tags: '',
        favorite: false,
        customFields: [],
      };
    }
    return { title: '', content: '', tags: '', favorite: false };
  });

  if (mode.kind === 'edit' && !editing) {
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

  const setField = <K extends 'title' | 'username' | 'email' | 'password' | 'url' | 'notes' | 'tags' | 'content' | 'favorite'>(
    key: K,
    value: (K extends 'favorite' ? boolean : string),
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const setCustomFields = (fields: CustomField[]) =>
    setForm((prev) => ({ ...prev, customFields: fields } as EditableLogin));

  const tagsArray = () =>
    'tags' in form
      ? form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const handleSave = async () => {
    setBusy(true);
    try {
      if (mode.kind === 'edit' && editing) {
        if (editing.type === 'login' && 'customFields' in form) {
          const fields = form.customFields.filter((f) => f.label.trim() || f.value.trim());
          const next: LoginEntry = {
            ...editing,
            type: 'login',
            title: form.title.trim() || 'Untitled login',
            username: form.username.trim(),
            email: form.email.trim(),
            password: form.password,
            url: form.url.trim(),
            notes: form.notes,
            tags: tagsArray(),
            favorite: form.favorite,
            customFields: fields,
            updatedAt: Date.now(),
          };
          await updateEntry(next);
        } else if (editing.type === 'secure_note' && 'content' in form) {
          const next: SecureNoteEntry = {
            ...editing,
            title: form.title.trim() || 'Untitled note',
            content: form.content,
            tags: tagsArray(),
            favorite: form.favorite,
            updatedAt: Date.now(),
          };
          await updateEntry(next);
        }
      } else if (mode.kind === 'new') {
        if (mode.type === 'login' && 'customFields' in form) {
          const fields = form.customFields.filter((f) => f.label.trim() || f.value.trim());
          await addEntry(
            createLoginEntry({
              title: form.title,
              username: form.username,
              email: form.email,
              password: form.password,
              url: form.url,
              notes: form.notes,
              tags: tagsArray(),
              favorite: form.favorite,
              customFields: fields,
            }),
          );
        } else if ('content' in form) {
          await addEntry(
            createSecureNoteEntry({
              title: form.title,
              content: form.content,
              tags: tagsArray(),
              favorite: form.favorite,
            }),
          );
        }
      }
      navigate({ name: 'vault', filter: 'all' });
    } finally {
      setBusy(false);
    }
  };

  const insertGeneratedPassword = () => {
    const password = generatePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    setField('password', password);
  };

  const title = mode.kind === 'edit' ? 'Edit entry' : isLogin ? 'New login' : 'New secure note';

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back
        </button>
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h1>
      </header>

      <Card>
        <Card.Body className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                name="title"
                label="Title"
                placeholder={isLogin ? 'e.g. GitHub' : 'e.g. Wi-Fi router settings'}
                value={'title' in form ? form.title : ''}
                onChange={(e) => setField('title', e.target.value)}
                autoFocus
              />
            </div>

            {isLogin && 'username' in form && (
              <>
                <Input
                  name="username"
                  label="Username"
                  value={form.username}
                  onChange={(e) => setField('username', e.target.value)}
                  autoComplete="off"
                />
                <Input
                  name="email"
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  autoComplete="off"
                />
                <div className="sm:col-span-2">
                  <PasswordField
                    name="password"
                    label="Password"
                    value={form.password}
                    onChange={(e) => setField('password', e.target.value)}
                    autoComplete="new-password"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <StrengthMeter password={form.password} />
                    <Button variant="secondary" size="sm" onClick={insertGeneratedPassword}>
                      <Dices className="h-3.5 w-3.5" aria-hidden />
                      Generate
                    </Button>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <Input
                    name="url"
                    label="Website"
                    placeholder="https://example.com"
                    type="url"
                    value={form.url}
                    onChange={(e) => setField('url', e.target.value)}
                    autoComplete="off"
                  />
                </div>
                <div className="sm:col-span-2">
                  <TextArea
                    name="notes"
                    label="Notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setField('notes', e.target.value)}
                  />
                </div>
              </>
            )}

            {'content' in form && (
              <div className="sm:col-span-2">
                <TextArea
                  name="content"
                  label="Content"
                  rows={8}
                  value={form.content}
                  onChange={(e) => setField('content', e.target.value)}
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <Input
                name="tags"
                label="Tags"
                placeholder="work, personal, family (comma separated)"
                value={'tags' in form ? form.tags : ''}
                onChange={(e) => setField('tags', e.target.value)}
              />
            </div>
          </div>

          {isLogin && 'customFields' in form && (
            <div className="flex flex-col gap-3 border-t border-vault-border pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-300">Custom fields</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCustomFields([...form.customFields, emptyCustomField()])}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Add field
                </Button>
              </div>
              {form.customFields.length === 0 && (
                <p className="text-xs text-zinc-600">
                  Add custom fields like API keys, security questions, or recovery codes.
                </p>
              )}
              {form.customFields.map((field, index) => (
                <div key={field.id} className="flex flex-wrap items-end gap-2 rounded-xl border border-vault-border bg-vault-bg/50 p-3">
                  <div className="min-w-[120px] flex-1">
                    <Input
                      name={`custom-label-${field.id}`}
                      label="Label"
                      value={field.label}
                      onChange={(e) => {
                        const next = [...form.customFields];
                        next[index] = { ...field, label: e.target.value };
                        setCustomFields(next);
                      }}
                    />
                  </div>
                  <div className="min-w-[140px] flex-[2]">
                    <Input
                      name={`custom-value-${field.id}`}
                      label="Value"
                      type={field.sensitive ? 'password' : 'text'}
                      value={field.value}
                      onChange={(e) => {
                        const next = [...form.customFields];
                        next[index] = { ...field, value: e.target.value };
                        setCustomFields(next);
                      }}
                    />
                  </div>
                  <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-vault-border px-3 text-xs text-zinc-400">
                    <input
                      type="checkbox"
                      checked={field.sensitive}
                      onChange={(e) => {
                        const next = [...form.customFields];
                        next[index] = { ...field, sensitive: e.target.checked };
                        setCustomFields(next);
                      }}
                    />
                    Masked
                  </label>
                  <button
                    type="button"
                    onClick={() => setCustomFields(form.customFields.filter((_, i) => i !== index))}
                    aria-label={`Remove field ${field.label || index + 1}`}
                    className="flex h-10 items-center rounded-lg border border-vault-border px-2.5 text-zinc-500 transition hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-vault-border pt-4">
            <button
              type="button"
              onClick={() => setField('favorite', !('favorite' in form ? form.favorite : false))}
              aria-pressed={'favorite' in form ? form.favorite : false}
              className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
                'favorite' in form && form.favorite ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Star className={`h-4 w-4 ${'favorite' in form && form.favorite ? 'fill-amber-400' : ''}`} aria-hidden />
              Favorite
            </button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={goBack}>
                Cancel
              </Button>
              <Button onClick={() => void handleSave()} loading={busy}>
                {mode.kind === 'edit' ? 'Save changes' : 'Create entry'}
              </Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      {isLogin && 'password' in form && form.password && (
        <p className="text-center text-[11px] text-zinc-600">
          Tip: use the generator and never reuse a password. Copy it with the copy button after saving.
        </p>
      )}
    </div>
  );
}
