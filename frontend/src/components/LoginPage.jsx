import { useState } from 'react';
import { getApiBaseUrl } from '../api/client';

const TEST_USERS = [
  { label: 'Aarav (hi-IN)', email: 'aarav.sharma@example.com' },
  { label: 'Priya (te-IN)', email: 'priya.reddy@example.com' },
  { label: 'Karthik (ta-IN)', email: 'karthik.iyer@example.com' },
];

export default function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('aarav.sharma@example.com');
  const [password, setPassword] = useState('test1234');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const base = getApiBaseUrl();
      const endpoint = isRegister ? `${base}/auth/register` : `${base}/auth/login`;
      const body = isRegister ? { email, password, full_name: fullName } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed');
      }
      localStorage.setItem('juno_user', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f172a', color: '#f8fafc', padding: 16 }}>
      <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 400, background: '#1e293b', padding: 24, borderRadius: 12, border: '1px solid #334155' }}>
        <h2 style={{ marginBottom: 8 }}>{isRegister ? 'Create Account' : 'Juno Medicare Login'}</h2>
        <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 16 }}>
          {isRegister ? 'Register a new patient account' : 'Sign in with your credentials or pick a test user'}
        </p>

        {!isRegister && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
            {TEST_USERS.map((u) => (
              <button
                key={u.email}
                type="button"
                onClick={() => { setEmail(u.email); setPassword('test1234'); }}
                style={{ fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid #475569', background: '#0f172a', color: '#38bdf8', cursor: 'pointer' }}
              >
                {u.label}
              </button>
            ))}
          </div>
        )}

        {isRegister && (
          <input
            type="text"
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            style={{ width: '100%', padding: 10, marginBottom: 10, borderRadius: 8, border: '1px solid #334155', background: '#0f172a', color: '#f8fafc' }}
          />
        )}

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ width: '100%', padding: 10, marginBottom: 10, borderRadius: 8, border: '1px solid #334155', background: '#0f172a', color: '#f8fafc' }}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ width: '100%', padding: 10, marginBottom: 12, borderRadius: 8, border: '1px solid #334155', background: '#0f172a', color: '#f8fafc' }}
        />

        {error && <p style={{ color: '#f87171', fontSize: 13, marginBottom: 10 }}>{error}</p>}

        <button
          type="submit"
          disabled={loading}
          style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#38bdf8', color: '#0f172a', fontWeight: 600, cursor: 'pointer' }}
        >
          {loading ? 'Please wait...' : isRegister ? 'Register' : 'Sign In'}
        </button>

        <button
          type="button"
          onClick={() => { setIsRegister(!isRegister); setError(''); }}
          style={{ width: '100%', marginTop: 10, background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 13 }}
        >
          {isRegister ? 'Already have an account? Sign In' : 'New user? Create an account'}
        </button>
      </form>
    </div>
  );
}
