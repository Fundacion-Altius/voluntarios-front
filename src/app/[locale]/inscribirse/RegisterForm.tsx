'use client';

import { useState, FormEvent } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from '@/i18n/navigation';

export function RegisterForm({
  initialOrgName,
  initialTenantSlug,
}: {
  initialOrgName?: string;
  initialTenantSlug?: string;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nombre.trim(), email: email.trim(), password }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Error al registrarse');
        setStatus('error');
        return;
      }

      await signIn('credentials', {
        email: email.trim(),
        password: '',
        name: nombre.trim(),
        role: data.user?.role || 'general',
        user_type: data.user?.user_type || 'staff',
        authToken: data.authToken,
        csrfToken: data.csrfToken,
        callbackUrl: '/es/portal/cursos',
      } as any);

      setStatus('sent');
      router.push('/es/portal/cursos');
    } catch (err: any) {
      setError(err.message || 'Error inesperado');
      setStatus('error');
    }
  }

  return (
    <div className="max-w-md mx-auto py-10 px-4">
      <h1 className="text-2xl font-bold mb-6">
        Inscribirse en Al alza{initialOrgName ? ` — ${initialOrgName}` : ''}
      </h1>
      {initialTenantSlug ? (
        <p className="mb-4 text-sm text-gray-500">Tenant: {initialTenantSlug}</p>
      ) : null}
      {error && <div className="mb-4 p-3 rounded bg-red-50 text-red-700">{error}</div>}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Nombre completo</label>
          <input
            className="w-full border rounded px-3 py-2"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            className="w-full border rounded px-3 py-2"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Contraseña (mín. 12 caracteres)</label>
          <input
            className="w-full border rounded px-3 py-2"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={12}
          />
        </div>
        <button
          className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          disabled={status === 'sending'}
        >
          {status === 'sending' ? 'Registrando...' : 'Registrarse'}
        </button>
        {status === 'sent' && (
          <p className="mt-4 text-green-600">Registro completado. Redirigiendo al curso...</p>
        )}
      </form>
      <p className="mt-6 text-sm text-gray-600">
        ¿Ya tienes cuenta?{' '}
        <a href="/es/login" className="text-blue-600">
          Inicia sesión
        </a>
      </p>
    </div>
  );
}
