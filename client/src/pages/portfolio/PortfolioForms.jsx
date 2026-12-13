import { Alert, Checkbox, Field, FormActions } from '../../components/common';
import useForm from '../../hooks/useForm';
import { splitList, toInputMonth } from '../../utils/format';
import { validatePortfolioItem, validateProfile } from '../../utils/validation';

/** Labels change per section so the same form reads naturally for each type. */
export const ITEM_COPY = {
  project: { title: 'Project name', subtitle: 'Context', subtitleHint: 'e.g. Hackathon, College project, Personal', meta: 'Highlight', metaHint: 'e.g. Team of 4, 1st place', url: 'Live demo link', tags: 'Tech stack' },
  experience: { title: 'Role', subtitle: 'Company / organisation', meta: 'Type', metaHint: 'e.g. Internship, Part-time', url: 'Company website', tags: 'Skills used' },
  education: { title: 'Degree / course', subtitle: 'Institution', meta: 'Score', metaHint: 'e.g. CGPA 8.7, 92%', url: 'Link', tags: 'Relevant coursework' },
  achievement: { title: 'Achievement', subtitle: 'Issued by / event', meta: 'Detail', metaHint: 'e.g. Rank 3 of 400', url: 'Certificate link', tags: 'Tags' },
};

/** Month inputs give "YYYY-MM"; the API wants a date, so use the 1st of the month. */
const monthToDate = (m) => (m ? `${m}-01` : null);

export function ItemForm({ type, item, onSubmit, onCancel, onDelete }) {
  const copy = ITEM_COPY[type];
  const f = useForm({
    initial: {
      title: item?.title || '',
      subtitle: item?.subtitle || '',
      meta: item?.meta || '',
      location: item?.location || '',
      startDate: toInputMonth(item?.startDate),
      endDate: toInputMonth(item?.endDate),
      current: item?.current || false,
      description: item?.description || '',
      bullets: (item?.bullets || []).join('\n'),
      tags: (item?.tags || []).join(', '),
      url: item?.url || '',
      repoUrl: item?.repoUrl || '',
      featured: item?.featured || false,
      visible: item?.visible ?? true,
    },
    validate: validatePortfolioItem,
    onSubmit: (v) =>
      onSubmit({
        type,
        title: v.title.trim(),
        subtitle: v.subtitle.trim(),
        meta: v.meta.trim(),
        location: v.location.trim(),
        startDate: monthToDate(v.startDate),
        endDate: v.current ? null : monthToDate(v.endDate),
        current: v.current,
        description: v.description.trim(),
        bullets: splitList(v.bullets, '\n').slice(0, 10),
        tags: splitList(v.tags).slice(0, 15),
        url: v.url.trim(),
        repoUrl: type === 'project' ? v.repoUrl.trim() : '',
        featured: v.featured,
        visible: v.visible,
      }),
  });

  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <div className="form-grid">
        <Field label={copy.title} name="title" error={f.errors.title} required>
          <input {...f.bind('title')} maxLength={120} />
        </Field>
        <Field label={copy.subtitle} name="subtitle" error={f.errors.subtitle} hint={copy.subtitleHint}>
          <input {...f.bind('subtitle')} maxLength={120} />
        </Field>
        <Field label="Start (month)" name="startDate" error={f.errors.startDate}>
          <input {...f.bind('startDate')} type="month" />
        </Field>
        <Field label="End (month)" name="endDate" error={f.errors.endDate}>
          <input {...f.bind('endDate')} type="month" disabled={f.values.current} min={f.values.startDate || undefined} />
        </Field>
        <Field label={copy.meta} name="meta" error={f.errors.meta} hint={copy.metaHint}>
          <input {...f.bind('meta')} maxLength={60} />
        </Field>
        <Field label="Location" name="location" error={f.errors.location}>
          <input {...f.bind('location')} maxLength={80} />
        </Field>
      </div>
      <Checkbox {...f.bindCheckbox('current')} label={type === 'education' ? 'Currently studying here' : 'Ongoing / present'} />

      {type !== 'education' && (
        <Field label="Short description" name="description" error={f.errors.description} hint="One or two sentences for your portfolio site">
          <textarea {...f.bind('description')} rows={2} maxLength={1000} />
        </Field>
      )}
      <Field label="Resume bullet points" name="bullets" error={f.errors.bullets} hint="One per line. Start with a verb and include a result.">
        <textarea {...f.bind('bullets')} rows={4} placeholder={'Built …\nReduced … by …'} />
      </Field>
      <Field label={copy.tags} name="tags" error={f.errors.tags} hint="Comma separated">
        <input {...f.bind('tags')} placeholder="React, Node.js, MongoDB" />
      </Field>
      <div className="form-grid">
        {type === 'project' && (
          <Field label="Repository link" name="repoUrl" error={f.errors.repoUrl}>
            <input {...f.bind('repoUrl')} type="url" placeholder="https://github.com/…" />
          </Field>
        )}
        <Field label={copy.url} name="url" error={f.errors.url}>
          <input {...f.bind('url')} type="url" placeholder="https://…" />
        </Field>
      </div>
      <div className="row">
        <Checkbox {...f.bindCheckbox('featured')} label="Featured" hint="(shown first)" />
        <Checkbox {...f.bindCheckbox('visible')} label="Visible" hint="(on resume and public API)" />
      </div>
      <FormActions
        onCancel={onCancel}
        submitting={f.submitting}
        submitLabel={item ? 'Save' : 'Add'}
        extra={item && <button type="button" className="btn btn--danger-ghost" onClick={onDelete}>Delete</button>}
      />
    </form>
  );
}

export function ProfileForm({ profile, onSubmit }) {
  const f = useForm({
    initial: {
      headline: profile.headline,
      summary: profile.summary,
      location: profile.location,
      contactEmail: profile.contactEmail,
      phone: profile.phone,
      links: profile.links.length ? profile.links : [{ label: 'GitHub', url: '' }, { label: 'LinkedIn', url: '' }],
      skills: profile.skills.length
        ? profile.skills.map((s) => ({ category: s.category, items: s.items.join(', ') }))
        : [{ category: 'Languages', items: '' }, { category: 'Frameworks & tools', items: '' }],
    },
    validate: validateProfile,
    onSubmit: (v) =>
      onSubmit({
        headline: v.headline.trim(),
        summary: v.summary.trim(),
        location: v.location.trim(),
        contactEmail: v.contactEmail.trim(),
        phone: v.phone.trim(),
        links: v.links.filter((l) => l.label.trim() && l.url.trim()).map((l) => ({ label: l.label.trim(), url: l.url.trim() })),
        skills: v.skills
          .map((s) => ({ category: s.category.trim(), items: splitList(s.items).slice(0, 30) }))
          .filter((s) => s.category && s.items.length),
      }),
  });

  const setRow = (key, i, field, value) => f.setField(key, f.values[key].map((row, j) => (j === i ? { ...row, [field]: value } : row)));
  const removeRow = (key, i) => f.setField(key, f.values[key].filter((_, j) => j !== i));
  const linkError = Object.entries(f.errors).find(([k, msg]) => k.startsWith('links') && msg)?.[1];

  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <div className="form-grid">
        <Field label="Headline" name="headline" error={f.errors.headline} hint="One line under your name">
          <input {...f.bind('headline')} maxLength={120} placeholder="Full-stack developer · MERN · Security" />
        </Field>
        <Field label="Location" name="location" error={f.errors.location}>
          <input {...f.bind('location')} maxLength={80} placeholder="City, India" />
        </Field>
        <Field label="Contact email" name="contactEmail" error={f.errors.contactEmail} hint="Shown publicly if your portfolio is public">
          <input {...f.bind('contactEmail')} type="email" maxLength={120} />
        </Field>
        <Field label="Phone" name="phone" error={f.errors.phone} hint="Only on your printed resume, never on the public API">
          <input {...f.bind('phone')} type="tel" maxLength={30} />
        </Field>
      </div>
      <Field label="Summary" name="summary" error={f.errors.summary} hint={`${f.values.summary.length}/1500 · 2-3 sentences about what you build`}>
        <textarea {...f.bind('summary')} rows={3} maxLength={1500} />
      </Field>

      <fieldset className="fieldset">
        <legend>Links</legend>
        {f.values.links.map((l, i) => (
          <div key={i} className="row">
            <input name={i === 0 ? 'links' : undefined} aria-label={`Link ${i + 1} label`} value={l.label} onChange={(e) => setRow('links', i, 'label', e.target.value)} placeholder="Label" className="w-label" maxLength={30} />
            <input aria-label={`Link ${i + 1} URL`} value={l.url} onChange={(e) => setRow('links', i, 'url', e.target.value)} placeholder="https://…" type="url" />
            <button type="button" className="icon-btn" aria-label={`Remove link ${i + 1}`} onClick={() => removeRow('links', i)}>×</button>
          </div>
        ))}
        {linkError && <p className="field__error">{linkError}</p>}
        {f.values.links.length < 8 && (
          <button type="button" className="btn btn--ghost btn--sm align-start" onClick={() => f.setField('links', [...f.values.links, { label: '', url: '' }])}>+ Link</button>
        )}
      </fieldset>

      <fieldset className="fieldset">
        <legend>Skills</legend>
        {f.values.skills.map((s, i) => (
          <div key={i} className="row">
            <input aria-label={`Skill group ${i + 1} name`} value={s.category} onChange={(e) => setRow('skills', i, 'category', e.target.value)} placeholder="Group" className="w-label" maxLength={40} />
            <input aria-label={`Skill group ${i + 1} skills`} value={s.items} onChange={(e) => setRow('skills', i, 'items', e.target.value)} placeholder="Comma separated: JavaScript, Python, SQL" />
            <button type="button" className="icon-btn" aria-label={`Remove skill group ${i + 1}`} onClick={() => removeRow('skills', i)}>×</button>
          </div>
        ))}
        {f.values.skills.length < 10 && (
          <button type="button" className="btn btn--ghost btn--sm align-start" onClick={() => f.setField('skills', [...f.values.skills, { category: '', items: '' }])}>+ Skill group</button>
        )}
      </fieldset>
      <FormActions submitting={f.submitting} submitLabel="Save profile" />
    </form>
  );
}
