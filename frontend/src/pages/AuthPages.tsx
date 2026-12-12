import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { useAuth } from '../auth/useAuth';

function errorMessage(reason: unknown) {
  return reason instanceof ApiError ? reason.message : 'Please try again.';
}

export function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? '/events', { replace: true });
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Welcome back"
      title={
        <>
          Sign in to
          <br />
          <span>your booth.</span>
        </>
      }
      description="Pick up where you left off and keep your next night out close."
      onSubmit={submit}
      error={error}
      submitLabel="Sign in"
      loading={submitting || loading}
    >
      <Field
        id="login-email"
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Field
        id="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <p className="auth-switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(password)) {
      setError('Use at least 8 characters with uppercase, lowercase, number, and symbol.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ name: name.trim(), email, password });
      navigate('/events', { replace: true });
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Join the audience"
      title={
        <>
          Make room
          <br />
          <span>for more plans.</span>
        </>
      }
      description="Create your account and keep every booking in one place."
      onSubmit={submit}
      error={error}
      submitLabel="Create account"
      loading={submitting || loading}
    >
      <Field
        id="register-name"
        label="Name"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Field
        id="register-email"
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Field
        id="register-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

function AuthLayout({
  eyebrow,
  title,
  description,
  onSubmit,
  error,
  submitLabel,
  loading,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
  onSubmit: (event: FormEvent) => void;
  error: string | null;
  submitLabel: string;
  loading: boolean;
  children: ReactNode;
}) {
  return (
    <section className="auth-page shell">
      <div className="auth-intro">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <form className="auth-form card" onSubmit={onSubmit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="auth-fields">{children}</div>
        <Button type="submit" className="auth-submit" disabled={loading}>
          {loading ? 'Working…' : submitLabel} <span aria-hidden="true">→</span>
        </Button>
      </form>
    </section>
  );
}
