import { useRef, useState } from 'react';
import { parseApiError } from '../api/client';

/** Moves keyboard focus to the first field (in form order) that has an error. */
export function focusFirstError(form, errors) {
  if (!form) return;
  const invalid = Array.from(form.elements).find((el) => el.name && errors[el.name]);
  invalid?.focus();
}

/**
 * Shared form state for every form in the app:
 * - `bind(name)` wires an input (value, onChange, id, aria attributes)
 * - client-side `validate(values)` runs first and returns { field: message }
 * - server 400s are mapped back onto fields via the API's `errors` array
 * - focus moves to the first invalid field after a failed submit
 */
export default function useForm({ initial, validate = () => ({}), onSubmit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);

  const setField = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  };

  const bind = (name) => ({
    id: name,
    name,
    value: values[name] ?? '',
    onChange: (e) => setField(name, e.target.value),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  const bindCheckbox = (name) => ({
    id: name,
    name,
    type: 'checkbox',
    checked: Boolean(values[name]),
    onChange: (e) => setField(name, e.target.checked),
  });

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setFormError('');
    const found = Object.fromEntries(Object.entries(validate(values)).filter(([, msg]) => msg));
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(formRef.current, found);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(values);
      setSubmitting(false);
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
      setSubmitting(false);
      focusFirstError(formRef.current, fieldErrors);
    }
  };

  return { values, setValues, setField, bind, bindCheckbox, errors, setErrors, formError, submitting, handleSubmit, formRef };
}
