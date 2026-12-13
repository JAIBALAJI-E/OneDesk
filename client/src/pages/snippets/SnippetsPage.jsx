import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseApiError } from '../../api/client';
import { snippetsApi } from '../../api/services';
import { Alert, Checkbox, Chip, EmptyState, Field, FormActions, PageHeader, Spinner, Tabs } from '../../components/common';
import Modal, { ConfirmDialog } from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import useDebounce from '../../hooks/useDebounce';
import useForm from '../../hooks/useForm';
import { formatShortDate, splitList } from '../../utils/format';
import { validateSnippet } from '../../utils/validation';

const KINDS = [
  { value: '', label: 'All' },
  { value: 'code', label: 'Code' },
  { value: 'command', label: 'Commands' },
  { value: 'note', label: 'Notes' },
];
const PAGE_SIZE = 12;

function SnippetForm({ snippet, onSaved, onCancel }) {
  const f = useForm({
    initial: {
      title: snippet?.title || '',
      kind: snippet?.kind || 'code',
      language: snippet?.language || '',
      tags: (snippet?.tags || []).join(', '),
      content: snippet?.content || '',
      pinned: snippet?.pinned || false,
    },
    validate: validateSnippet,
    onSubmit: async (v) => {
      const payload = { title: v.title.trim(), kind: v.kind, language: v.language.trim(), tags: splitList(v.tags).slice(0, 10), content: v.content, pinned: v.pinned };
      onSaved(snippet ? await snippetsApi.update(snippet._id, payload) : await snippetsApi.create(payload));
    },
  });

  // Tab inserts two spaces in the editor instead of leaving the field.
  const onKeyDown = (e) => {
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const el = e.target;
    const { selectionStart: start, selectionEnd: end } = el;
    const next = `${el.value.slice(0, start)}  ${el.value.slice(end)}`;
    f.setField('content', next);
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2; });
  };

  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <div className="form-grid">
        <Field label="Title" name="title" error={f.errors.title} required>
          <input {...f.bind('title')} placeholder="e.g. Free a port on Windows" maxLength={120} />
        </Field>
        <Field label="Kind" name="kind">
          <select {...f.bind('kind')}>
            <option value="code">Code</option>
            <option value="command">Command</option>
            <option value="note">Note</option>
          </select>
        </Field>
        <Field label="Language" name="language" error={f.errors.language} hint="e.g. javascript, python, bash">
          <input {...f.bind('language')} maxLength={30} list="languages" />
        </Field>
        <Field label="Tags" name="tags" error={f.errors.tags} hint="Comma separated">
          <input {...f.bind('tags')} placeholder="git, react, viva" />
        </Field>
      </div>
      <datalist id="languages">
        {['javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'sql', 'bash', 'powershell', 'html', 'css', 'json'].map((l) => <option key={l} value={l} />)}
      </datalist>
      <Field label="Content" name="content" error={f.errors.content} required hint={`${f.values.content.length.toLocaleString()} / 20,000`}>
        <textarea {...f.bind('content')} onKeyDown={onKeyDown} rows={10} className="code-input" spellCheck={false} maxLength={20000} />
      </Field>
      <Checkbox {...f.bindCheckbox('pinned')} label="Pin to top" />
      <FormActions onCancel={onCancel} submitting={f.submitting} submitLabel={snippet ? 'Save snippet' : 'Add snippet'} />
    </form>
  );
}

function SnippetCard({ snippet, onEdit, onDelete, onPin, onTag }) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const lines = snippet.content.split('\n');
  const long = lines.length > 12;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.content);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Copy failed: select the text and copy it manually');
    }
  };

  return (
    <article className={`snippet ${snippet.pinned ? 'snippet--pinned' : ''}`}>
      <header className="snippet__head">
        <div>
          <h3>{snippet.title}</h3>
          <span className="muted small">
            {snippet.kind}{snippet.language && ` · ${snippet.language}`} · {formatShortDate(snippet.updatedAt)}
          </span>
        </div>
        <div className="snippet__actions">
          <button type="button" className={`icon-btn icon-btn--sm ${snippet.pinned ? 'is-on' : ''}`} aria-label={snippet.pinned ? 'Unpin' : 'Pin'} aria-pressed={snippet.pinned} onClick={() => onPin(snippet)} title={snippet.pinned ? 'Unpin' : 'Pin'}>📌</button>
          <button type="button" className="icon-btn icon-btn--sm" aria-label={`Edit ${snippet.title}`} onClick={() => onEdit(snippet)} title="Edit">✎</button>
          <button type="button" className="icon-btn icon-btn--sm" aria-label={`Delete ${snippet.title}`} onClick={() => onDelete(snippet)} title="Delete">×</button>
        </div>
      </header>
      <div className="snippet__code">
        <pre className={snippet.kind === 'note' ? 'is-note' : ''}><code>{expanded || !long ? snippet.content : lines.slice(0, 12).join('\n')}</code></pre>
        <button type="button" className="btn btn--sm snippet__copy" onClick={copy}>Copy</button>
      </div>
      {long && (
        <button type="button" className="link-btn" onClick={() => setExpanded((x) => !x)}>
          {expanded ? 'Show less' : `Show all ${lines.length} lines`}
        </button>
      )}
      {snippet.tags.length > 0 && (
        <div className="chip-row">
          {snippet.tags.map((t) => <Chip key={t} onClick={() => onTag(t)}>#{t}</Chip>)}
        </div>
      )}
    </article>
  );
}

export default function SnippetsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('search') || '');
  const search = useDebounce(searchText.trim());
  const [tag, setTag] = useState('');
  const [kind, setKind] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [modal, setModal] = useState(null);

  useEffect(() => setLimit(PAGE_SIZE), [search, tag, kind]); // new filter -> back to first page
  useEffect(() => {
    setParams(search ? { search } : {}, { replace: true });
  }, [search, setParams]);

  const list = useAsync(() => snippetsApi.list({ search: search || undefined, tag: tag || undefined, kind: kind || undefined, limit: Math.min(limit, 50) }), [search, tag, kind, limit]);
  const meta = useAsync(() => snippetsApi.tags(), []);

  const refresh = () => {
    list.reload();
    meta.reload();
  };
  const close = () => setModal(null);

  const togglePin = async (s) => {
    try {
      await snippetsApi.update(s._id, { pinned: !s.pinned });
      list.reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const items = list.data?.items || [];
  const total = list.data?.pagination?.total || 0;
  const filtered = Boolean(search || tag || kind);

  return (
    <div className="page">
      <PageHeader
        title="Snippet vault"
        subtitle="Code, commands and notes you keep coming back to."
        actions={<button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'edit' })}>+ Snippet</button>}
      />

      <div className="card">
        <div className="toolbar">
          <input type="search" className="toolbar__search" aria-label="Search snippets" placeholder="Search titles, content and tags…" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          <Tabs label="Kind" tabs={KINDS} active={kind} onChange={setKind} />
        </div>
        {meta.data?.tags?.length > 0 && (
          <div className="chip-row" aria-label="Filter by tag">
            {meta.data.tags.slice(0, 20).map(({ tag: t, count }) => (
              <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? '' : t)}>#{t} <small>{count}</small></Chip>
            ))}
          </div>
        )}
      </div>

      <Alert onRetry={list.reload}>{list.error}</Alert>
      {list.loading && !list.data ? (
        <Spinner />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="{ }"
            title={filtered ? 'No matching snippets' : 'Your vault is empty'}
            action={!filtered && <button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'edit' })}>Save your first snippet</button>}
          >
            {filtered ? 'Try another search or clear the filters.' : 'Save the commands and code you keep Googling: git fixes, setup steps, viva notes.'}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className={`snippet-grid ${list.loading ? 'is-refreshing' : ''}`}>
            {items.map((s) => (
              <SnippetCard key={s._id} snippet={s} onPin={togglePin} onTag={setTag} onEdit={(item) => setModal({ kind: 'edit', item })} onDelete={(item) => setModal({ kind: 'delete', item })} />
            ))}
          </div>
          {items.length < total && (
            <div className="center">
              <button type="button" className="btn btn--ghost" onClick={() => setLimit((l) => l + PAGE_SIZE)} disabled={list.loading || limit >= 50}>
                {limit >= 50 ? 'Refine your search to see more' : `Show more (${total - items.length} left)`}
              </button>
            </div>
          )}
        </>
      )}

      {modal?.kind === 'edit' && (
        <Modal title={modal.item ? 'Edit snippet' : 'New snippet'} onClose={close} size="lg">
          <SnippetForm snippet={modal.item} onCancel={close} onSaved={(s) => { toast.success(modal.item ? 'Saved' : `Saved "${s.title}"`); close(); refresh(); }} />
        </Modal>
      )}
      {modal?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete snippet?"
          message={`"${modal.item.title}" will be permanently deleted.`}
          confirmLabel="Delete"
          onCancel={close}
          onConfirm={async () => {
            try {
              await snippetsApi.remove(modal.item._id);
              toast.success('Deleted');
              close();
              refresh();
            } catch (err) {
              toast.error(parseApiError(err).message);
            }
          }}
        />
      )}
    </div>
  );
}

export { SnippetForm };
