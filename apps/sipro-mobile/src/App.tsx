import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import type { Product, SiproProfile } from './types';
import './styles.css';

type Screen = 'dashboard' | 'products';

const currency = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 });

function userMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.';
  return message || 'No fue posible completar la operación. Inténtalo nuevamente.';
}

function categoryName(product: Product) {
  if (Array.isArray(product.sipro_categorias)) return product.sipro_categorias[0]?.nombre ?? 'Sin categoría';
  return product.sipro_categorias?.nombre ?? 'Sin categoría';
}

async function loadProfile(authUserId: string) {
  const { data, error } = await supabase
    .from('sipro_usuarios')
    .select('id,auth_user_id,nombre,email,rol,activo')
    .eq('auth_user_id', authUserId)
    .eq('activo', true)
    .single();
  if (error || !data) throw new Error('La cuenta no pertenece a un usuario activo de SIPRO.');
  return data as SiproProfile;
}

function Login({ onAuthenticated }: { onAuthenticated: (session: Session, profile: SiproProfile) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (authError || !data.session || !data.user) throw authError ?? new Error('No se pudo abrir la sesión.');
      const profile = await loadProfile(data.user.id);
      onAuthenticated(data.session, profile);
    } catch (currentError) {
      await supabase.auth.signOut();
      setError(userMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  return <main className="login-page"><section className="login-card">
    <div className="brand-mark">S</div>
    <p className="eyebrow">SISTEMA DE INVENTARIO</p>
    <h1>Hotel El Silencio del Campo</h1>
    <p className="muted">Acceso móvil SIPRO</p>
    <form onSubmit={submit}>
      <label>Correo electrónico<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
      <label>Contraseña<span className="password-row"><input type={visible ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button className="text-button" type="button" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Ver'}</button></span></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={loading}>{loading ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
    <p className="security-note">La sesión no se almacena en el dispositivo durante esta fase inicial.</p>
  </section></main>;
}

function Dashboard({ profile, onProducts }: { profile: SiproProfile; onProducts: () => void }) {
  const [stats, setStats] = useState({ products: '—', lowStock: '—', today: '—' });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const [products, movements] = await Promise.all([
          supabase.from('sipro_productos').select('stock,stock_minimo').eq('activo', true),
          supabase.from('sipro_movimientos_stock').select('id', { count: 'exact', head: true }).gte('fecha', start.toISOString())
        ]);
        if (products.error || movements.error) throw products.error ?? movements.error;
        if (active) setStats({ products: String(products.data.length), lowStock: String(products.data.filter(product => product.stock <= product.stock_minimo).length), today: String(movements.count ?? 0) });
      } catch (currentError) {
        if (active) setError(userMessage(currentError));
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  return <><header className="topbar"><div><p className="eyebrow">SIPRO MÓVIL</p><strong>Hola, {profile.nombre.split(' ')[0]}</strong></div><span className="role">{profile.rol}</span></header>
    <main className="page"><section className="hero"><p>Estado actual del inventario</p><h1>Hotel El Silencio del Campo</h1><span className="connection">● Conectado a SIPRO</span></section>
      {error && <p className="error" role="alert">{error}</p>}
      <section className="stats"><article><strong>{stats.products}</strong><span>Productos activos</span></article><article><strong>{stats.lowStock}</strong><span>Stock bajo</span></article><article><strong>{stats.today}</strong><span>Movimientos hoy</span></article></section>
      <button className="primary wide" onClick={onProducts}>Ver inventario</button>
      <section className="next"><h2>Próximamente</h2><p>Entradas, salidas, escáner por cámara, usuarios y reportes se conectarán usando las mismas políticas SIPRO, sin duplicar datos.</p></section>
    </main></>;
}

function Products({ onBack }: { onBack: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error: requestError } = await supabase.from('sipro_productos').select('id,codigodebarra,nombre,precio,stock,stock_minimo,sipro_categorias(nombre)').eq('activo', true).order('nombre').limit(100);
        if (requestError) throw requestError;
        if (active) setProducts((data ?? []) as Product[]);
      } catch (currentError) {
        if (active) setError(userMessage(currentError));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => products.filter(product => `${product.nombre} ${product.codigodebarra} ${categoryName(product)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [products, query]);
  return <><header className="topbar"><button className="back" onClick={onBack}>‹</button><div><p className="eyebrow">INVENTARIO</p><strong>Productos</strong></div></header>
    <main className="page"><input className="search" placeholder="Buscar por nombre o código" value={query} onChange={event => setQuery(event.target.value)} />
      {loading && <p className="muted">Cargando inventario…</p>}{error && <p className="error" role="alert">{error}</p>}
      <section className="product-list">{visible.map(product => <article className="product" key={product.id}><div><strong>{product.nombre}</strong><span>{categoryName(product)} · {product.codigodebarra}</span><small>{currency.format(product.precio)}</small></div><div className={product.stock <= product.stock_minimo ? 'stock low' : 'stock'}><strong>{product.stock}</strong><span>en stock</span></div></article>)}</section>
      {!loading && !error && visible.length === 0 && <p className="muted">No se encontraron productos.</p>}
    </main></>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<SiproProfile | null>(null);
  const [screen, setScreen] = useState<Screen>('dashboard');

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (event === 'SIGNED_OUT' || !currentSession) { setSession(null); setProfile(null); setScreen('dashboard'); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!session || !profile) return <Login onAuthenticated={(currentSession, currentProfile) => { setSession(currentSession); setProfile(currentProfile); }} />;
  async function logout() { await supabase.auth.signOut(); setSession(null); setProfile(null); }
  return <div className="app-shell"><div className="app-content">{screen === 'dashboard' ? <Dashboard profile={profile} onProducts={() => setScreen('products')} /> : <Products onBack={() => setScreen('dashboard')} />}</div><nav><button className={screen === 'dashboard' ? 'active' : ''} onClick={() => setScreen('dashboard')}>Inicio</button><button className={screen === 'products' ? 'active' : ''} onClick={() => setScreen('products')}>Productos</button><button onClick={() => void logout()}>Salir</button></nav></div>;
}
