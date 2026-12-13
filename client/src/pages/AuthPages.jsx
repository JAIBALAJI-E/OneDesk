import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Field } from '../components/common';
import { useAuth } from '../context/AuthContext';
import useForm from '../hooks/useForm';
import { validateLogin, validateRegister } from '../utils/validation';

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth">
      <div className="auth__panel">
        <div className="brand auth__brand">
          <span className="brand__mark" aria-hidden="true" /> OneDesk
        </div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <p className="auth__footer">{footer}</p>
      </div>
      <aside className="auth__aside" aria-hidden="true">
        <h2>Your student life, one desk.</h2>
        <ul>
          <li><strong>Study planner</strong> · deadlines, exams, progress</li>
          <li><strong>Expenses</strong> · split bills, settle up fairly</li>
          <li><strong>Snippet vault</strong> · code & commands you reuse</li>
          <li><strong>Portfolio</strong> · one source for your site and resume</li>
        </ul>
      </aside>
    </main>
  );
}

/** After login/register, return to the page the user originally wanted. */
function useRedirectBack() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => navigate(location.state?.from?.pathname || '/', { replace: true });
}

export function LoginPage() {
  const { login } = useAuth();
  const back = useRedirectBack();
  const f = useForm({
    initial: { email: '', password: '' },
    validate: validateLogin,
    onSubmit: async (v) => {
      await login({ email: v.email.trim(), password: v.password });
      back();
    },
  });

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to your desk." footer={<>New here? <Link to="/register">Create an account</Link></>}>
      <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
        <Alert>{f.formError}</Alert>
        <Field label="Email" name="email" error={f.errors.email}>
          <input {...f.bind('email')} type="email" autoComplete="email" />
        </Field>
        <Field label="Password" name="password" error={f.errors.password}>
          <input {...f.bind('password')} type="password" autoComplete="current-password" />
        </Field>
        <button type="submit" className="btn btn--primary btn--block" disabled={f.submitting}>
          {f.submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const back = useRedirectBack();
  const f = useForm({
    initial: { name: '', username: '', email: '', password: '', confirmPassword: '' },
    validate: validateRegister,
    onSubmit: async (v) => {
      await register({ name: v.name.trim(), username: v.username.trim().toLowerCase(), email: v.email.trim(), password: v.password });
      back();
    },
  });

  return (
    <AuthLayout title="Create your account" subtitle="Takes under a minute." footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
        <Alert>{f.formError}</Alert>
        <Field label="Name" name="name" error={f.errors.name}>
          <input {...f.bind('name')} autoComplete="name" maxLength={50} />
        </Field>
        <Field label="Username" name="username" error={f.errors.username} hint="Used in your public portfolio link">
          <input {...f.bind('username')} autoComplete="username" maxLength={30} autoCapitalize="none" />
        </Field>
        <Field label="Email" name="email" error={f.errors.email}>
          <input {...f.bind('email')} type="email" autoComplete="email" />
        </Field>
        <Field label="Password" name="password" error={f.errors.password} hint="At least 8 characters, with a letter and a number">
          <input {...f.bind('password')} type="password" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" name="confirmPassword" error={f.errors.confirmPassword}>
          <input {...f.bind('confirmPassword')} type="password" autoComplete="new-password" />
        </Field>
        <button type="submit" className="btn btn--primary btn--block" disabled={f.submitting}>
          {f.submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
