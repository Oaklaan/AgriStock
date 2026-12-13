import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { isAxiosError } from 'axios';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2, Sprout } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { GoogleCredentialResponse } from '../types/google-identity';

type AuthMode = 'login' | 'register';

interface AuthFormData {
  name: string;
  email: string;
  password: string;
  warehouseId: string;
}

const BG_IMAGE = 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1800&q=80&auto=format&fit=crop';

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [googleWarehouseId, setGoogleWarehouseId] = useState('');
  const [pendingGoogleCredential, setPendingGoogleCredential] = useState<string | null>(null);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleWarehouseRef = useRef('');
  googleWarehouseRef.current = googleWarehouseId;

  const { data: providerConfig, isError: providerConfigError } = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: authApi.providers,
    retry: false,
  });
  const googleClientId = providerConfig?.googleClientId ?? null;
  const { data: registrationOptions, isLoading: warehousesLoading, isError: warehousesError } = useQuery({
    queryKey: ['auth', 'registration-options'],
    queryFn: authApi.registrationOptions,
    enabled: mode === 'register' || Boolean(googleClientId),
    retry: false,
  });
  const warehouses = registrationOptions?.warehouses ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AuthFormData>({
    defaultValues: { name: '', email: '', password: '', warehouseId: '' },
  });

  const finishGoogleSignIn = useCallback(async (credential: string, warehouseId?: string) => {
    setLoading(true);
    try {
      const response = await authApi.google(credential, warehouseId);
      setAuth(response.token, response.user);
      setPendingGoogleCredential(null);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      if (isAxiosError<{ error?: string; code?: string }>(error)) {
        if (error.response?.data?.code === 'WAREHOUSE_REQUIRED') {
          setPendingGoogleCredential(credential);
          toast.info('Choose a warehouse to finish creating your account.');
        } else {
          toast.error(error.response?.data?.error || 'Google sign-in failed');
        }
      } else {
        toast.error('Google sign-in failed');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, setAuth]);

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return;
    let active = true;

    const renderGoogleButton = () => {
      if (!active || !window.google?.accounts.id || !googleButtonRef.current) return;
      const container = googleButtonRef.current;
      container.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response: GoogleCredentialResponse) => {
          if (response.credential) {
            void finishGoogleSignIn(response.credential, googleWarehouseRef.current || undefined);
          }
        },
      });
      window.google.accounts.id.renderButton(container, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        width: Math.max(200, Math.min(container.clientWidth, 380)),
      });
      setGoogleError('');
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]');
    if (window.google?.accounts.id) {
      renderGoogleButton();
    } else if (script) {
      script.addEventListener('load', renderGoogleButton);
      script.addEventListener('error', () => setGoogleError('Google sign-in could not be loaded.'));
    } else {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      script.addEventListener('load', renderGoogleButton);
      script.addEventListener('error', () => setGoogleError('Google sign-in could not be loaded.'));
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      script?.removeEventListener('load', renderGoogleButton);
      if (googleButtonRef.current) googleButtonRef.current.replaceChildren();
    };
  }, [finishGoogleSignIn, googleClientId]);

  const onSubmit = async (data: AuthFormData) => {
    setLoading(true);
    try {
      const response = mode === 'login'
        ? await authApi.login(data.email, data.password)
        : await authApi.register({
            name: data.name,
            email: data.email,
            password: data.password,
            warehouseId: data.warehouseId,
          });
      setAuth(response.token, response.user);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      if (isAxiosError<{ error?: string }>(error)) {
        toast.error(error.response?.data?.error || (mode === 'login' ? 'Sign-in failed' : 'Account creation failed'));
      } else {
        toast.error(mode === 'login' ? 'Sign-in failed' : 'Account creation failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    reset({ name: '', email: '', password: '', warehouseId: '' });
    setPendingGoogleCredential(null);
  };

  const inputStyle = { display: 'block', marginTop: 6 };
  const labelStyle = {
    display: 'block',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--sand)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  };

  return (
    <div className="min-h-screen flex">
      <div
        className="hidden lg:flex lg:w-3/5 relative flex-col justify-end p-14"
        style={{ backgroundImage: `url(${BG_IMAGE})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      >
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(10,8,4,0.92) 0%, rgba(10,8,4,0.30) 55%, rgba(10,8,4,0.10) 100%)' }} />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(90,170,77,0.25)', border: '1px solid rgba(90,170,77,0.4)' }}>
              <Sprout size={20} style={{ color: 'var(--lime)' }} />
            </div>
            <span style={{ fontWeight: 600, fontSize: 18, color: 'var(--cream)' }}>AgriInventory</span>
          </div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 42, fontWeight: 700, lineHeight: 1.15, color: 'var(--cream)', marginBottom: 16, maxWidth: 480 }}>
            Every seed planted,<br />every harvest tracked.
          </h1>
          <p style={{ fontSize: 15, color: 'var(--sand)', maxWidth: 420, lineHeight: 1.7 }}>
            Agricultural inventory management that keeps your products, stock, and orders in view.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-8" style={{ background: 'var(--bark)', minHeight: '100vh', overflowY: 'auto' }}>
        <div className="w-full max-w-md fade-up" style={{ paddingTop: 28, paddingBottom: 28 }}>
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(90,170,77,0.2)', border: '1px solid rgba(90,170,77,0.35)' }}>
              <Sprout size={18} style={{ color: 'var(--lime)' }} />
            </div>
            <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: 'var(--cream)' }}>AgriInventory</span>
          </div>

          <h2 className="page-title" style={{ fontSize: 28, marginBottom: 6 }}>
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--sand)', marginBottom: 22 }}>
            {mode === 'login' ? 'Sign in to your inventory dashboard' : 'Create a warehouse account to get started'}
          </p>

          <div role="tablist" aria-label="Authentication method" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', padding: 4, borderRadius: 12, background: 'rgba(255,255,255,0.05)', marginBottom: 20 }}>
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                onClick={() => changeMode(tab)}
                style={{
                  border: 0, borderRadius: 9, padding: '9px 12px', cursor: 'pointer',
                  background: mode === tab ? 'rgba(90,170,77,0.2)' : 'transparent',
                  color: mode === tab ? 'var(--cream)' : 'var(--sand)',
                  fontSize: 12, fontWeight: 600,
                }}
              >
                {tab === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {mode === 'register' && (
              <>
                <label style={labelStyle}>
                  Full name
                  <input
                    {...register('name', { required: 'Enter your name', minLength: { value: 2, message: 'Name must be at least 2 characters' }, maxLength: 120 })}
                    className="input"
                    autoComplete="name"
                    maxLength={120}
                    style={inputStyle}
                  />
                  {errors.name && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>{errors.name.message}</span>}
                </label>
              </>
            )}
            <label style={labelStyle}>
              Email address
              <input
                {...register('email', {
                  required: 'Enter your email address',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' },
                })}
                type="email"
                className="input"
                placeholder="you@example.com"
                autoComplete="email"
                style={inputStyle}
              />
              {errors.email && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>{errors.email.message}</span>}
            </label>

            <label style={labelStyle}>
              Password
              <span style={{ display: 'block', position: 'relative', marginTop: 6 }}>
                <input
                  {...register('password', {
                    required: 'Enter your password',
                    minLength: {
                      value: mode === 'login' ? 6 : 12,
                      message: mode === 'login' ? 'Password must be at least 6 characters' : 'New passwords must be at least 12 characters',
                    },
                    maxLength: { value: 72, message: 'Password must be 72 characters or fewer' },
                    validate: (password) => mode === 'login'
                      || new TextEncoder().encode(password).length <= 72
                      || 'Password must be 72 bytes or fewer',
                  })}
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  placeholder={mode === 'login' ? 'Your password' : 'At least 12 characters'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((visible) => !visible)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--sand)' }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
              {errors.password && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>{errors.password.message}</span>}
            </label>

            {mode === 'register' && (
              <label style={labelStyle}>
                Warehouse
                <select
                  {...register('warehouseId', { required: 'Select your warehouse' })}
                  className="input"
                  disabled={warehousesLoading || warehousesError || warehouses.length === 0}
                  style={inputStyle}
                >
                  <option value="">Select an active warehouse</option>
                  {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                </select>
                {errors.warehouseId && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>{errors.warehouseId.message}</span>}
                {warehousesError && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>Could not load warehouses. Please try again.</span>}
                {!warehousesLoading && !warehousesError && warehouses.length === 0 && <span role="alert" style={{ display: 'block', color: '#e88878', fontSize: 11, marginTop: 4 }}>No active warehouses are available for registration.</span>}
              </label>
            )}

            {mode === 'register' && (
              <p style={{ fontSize: 11, color: 'var(--sand)', opacity: 0.75 }}>
                New accounts receive Warehouse access for the selected warehouse. Administrators assign Manager and Admin access.
              </p>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'register' && (warehousesLoading || warehousesError || warehouses.length === 0))}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px 18px', marginTop: 4, fontSize: 14 }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Sprout size={16} />}
              {loading ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : (mode === 'login' ? 'Sign in' : 'Create account')}
            </button>
          </form>

          <section
            aria-label="Google sign-in"
            style={{
              marginTop: 22,
              padding: 16,
              borderRadius: 16,
              background: 'linear-gradient(145deg, rgba(255,255,255,0.055), rgba(255,255,255,0.025))',
              border: '1px solid rgba(255,255,255,0.09)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <span style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.12)' }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--sand)', letterSpacing: '0.12em' }}>OR CONTINUE WITH</span>
              <span style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.12)' }} />
            </div>
            <div style={{ textAlign: 'center', marginBottom: 14 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--cream)' }}>Your Google account</p>
              <p style={{ fontSize: 11, color: 'var(--sand)', opacity: 0.7, marginTop: 4 }}>
                {mode === 'login' ? 'Sign in securely without another password.' : 'Create your account securely with Google.'}
              </p>
            </div>
            {providerConfigError && (
              <p role="status" style={{ fontSize: 11, color: '#e09828', textAlign: 'center', padding: '10px 8px' }}>
                Could not reach the sign-in API to check Google configuration. Make sure the backend is running, then reload this page.
              </p>
            )}
            {providerConfig && !googleClientId && (
              <div role="status" style={{ textAlign: 'center', padding: '12px 8px' }}>
                <p style={{ fontSize: 12, color: 'var(--sand)' }}>Google sign-in is not set up yet.</p>
                <p style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.6, marginTop: 4 }}>An administrator can enable it in the server configuration.</p>
              </div>
            )}
            {googleClientId && (
              <>
              {pendingGoogleCredential && (
                <label style={{ ...labelStyle, marginBottom: 12, textTransform: 'none', letterSpacing: 0 }}>
                  Choose a warehouse to finish creating your Google account
                  <select
                    value={googleWarehouseId}
                    onChange={(event) => setGoogleWarehouseId(event.target.value)}
                    className="input"
                    disabled={warehousesLoading || warehousesError}
                    style={inputStyle}
                  >
                    <option value="">Select an active warehouse</option>
                    {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={loading || !googleWarehouseId}
                    onClick={() => void finishGoogleSignIn(pendingGoogleCredential, googleWarehouseId)}
                    style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
                  >
                    {loading ? 'Finishing account…' : 'Finish Google sign-up'}
                  </button>
                </label>
              )}
              <div
                ref={googleButtonRef}
                style={{
                  minHeight: 44,
                  display: 'flex',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  borderRadius: 10,
                  opacity: loading ? 0.55 : 1,
                  pointerEvents: loading ? 'none' : 'auto',
                }}
              />
              {googleError && <p role="alert" style={{ color: '#e88878', fontSize: 11, marginTop: 8, textAlign: 'center' }}>{googleError}</p>}
              {warehousesError && <p role="alert" style={{ color: '#e88878', fontSize: 11, marginTop: 8, textAlign: 'center' }}>Warehouse options are unavailable for new Google accounts.</p>}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
