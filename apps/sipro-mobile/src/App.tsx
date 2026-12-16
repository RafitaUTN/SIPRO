import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowDownToLine, ArrowLeftRight, BarChart3, Download, Eye, EyeOff, FileSpreadsheet, LayoutDashboard, LogIn, LogOut, Package, Users } from 'lucide-react';
import { supabase } from './lib/supabase';
import { Products } from './components/Products';
import { Header, Loading, Pagination, pageSize } from './components/Shared';
import { ReportExport } from './components/ReportExport';
import type { ExportRequest } from './components/ReportExport';
import { userMessage as message, readWithRetry } from './lib/errors';
import { clearActivity, isSessionExpired, markActivity } from './lib/secureSession';
import { checkMobileUpdate, installMobileUpdate, tryAutomaticInstall } from './lib/mobileUpdates';
import type { MobileUpdate } from './lib/mobileUpdates';
import type { Product, SiproProfile } from './types';
import './styles.css';
import './mobile-overrides.css';

type Screen = 'dashboard' | 'products' | 'users' | 'movements' | 'reports';
type PageResult<T> = { data: T[]; total: number };
const categoryName = (product: Product) => Array.isArray(product.sipro_categorias) ? product.sipro_categorias[0]?.nombre ?? 'Sin categoría' : product.sipro_categorias?.nombre ?? 'Sin categoría';
async function allRows<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) { const rows: T[] = []; for (let offset = 0; ; offset += 1000) { const { data, error } = await readWithRetry(() => load(offset, offset + 999)); if (error) throw error; rows.push(...data ?? []); if (!data || data.length < 1000) return rows; } }
async function profileFor(authUserId: string) { const { data, error } = await supabase.from('sipro_usuarios').select('id,auth_user_id,nombre,email,rol,activo').eq('auth_user_id', authUserId).eq('activo', true).single(); if (error || !data) throw new Error('La cuenta no pertenece a un usuario activo de SIPRO.'); return data as SiproProfile; }

function Login({ onAuthenticated }: { onAuthenticated: (session: Session, profile: SiproProfile) => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [visible, setVisible] = useState(false); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent) { event.preventDefault(); setLoading(true); setError(''); try { const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }); if (authError || !data.session || !data.user) throw authError ?? new Error('No se pudo abrir la sesión.'); onAuthenticated(data.session, await profileFor(data.user.id)); } catch (reason) { await supabase.auth.signOut(); setError(message(reason)); } finally { setLoading(false); } }
  return <main className="login-page"><section className="login-card"><div className="login-identity"><img src="/logo-hotel.png" alt="Hotel El Silencio del Campo" /><strong>Hotel El Silencio del Campo</strong><span>Sistema de inventario</span></div><h1>Iniciar sesión</h1><form onSubmit={submit}><label>Correo electrónico<input type="email" placeholder="correo@admin.com" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label><label className="password-field">Contraseña<input type={visible ? 'text' : 'password'} placeholder="Contraseña" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button className="password-toggle" type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible}>{visible ? <EyeOff size={20} /> : <Eye size={20} />}</button></label>{error && <p className="error" role="alert">{error}</p>}<button className="primary" disabled={loading}>{loading ? 'Ingresando…' : <><LogIn size={19} /> Ingresar</>}</button></form></section></main>;
}

function Dashboard({ profile, onScreen }: { profile: SiproProfile; onScreen: (screen: Screen) => void }) {
  const [stats, setStats] = useState({ products: '—', users: '—', low: '—', movements: '—' }); const [error, setError] = useState('');
  useEffect(() => { let active = true; void (async () => { try { const today = new Date(); today.setHours(0, 0, 0, 0); const [products, users, movements] = await Promise.all([supabase.from('sipro_productos').select('stock,stock_minimo').eq('activo', true), supabase.from('sipro_usuarios').select('id', { count: 'exact', head: true }).eq('activo', true), supabase.from('sipro_movimientos_stock').select('id', { count: 'exact', head: true }).gte('fecha', today.toISOString())]); if (products.error || users.error || movements.error) throw products.error ?? users.error ?? movements.error; if (active) setStats({ products: String(products.data.length), users: String(users.count ?? 0), low: String(products.data.filter(p => p.stock <= p.stock_minimo).length), movements: String(movements.count ?? 0) }); } catch (reason) { if (active) setError(message(reason)); } })(); return () => { active = false; }; }, []);
  const statsCards = [[Package, stats.products, 'Productos activos'], [Users, stats.users, 'Usuarios activos'], [BarChart3, stats.low, 'Stock bajo'], [ArrowLeftRight, stats.movements, 'Movimientos hoy']] as const;
  const quick = [[Package, 'Productos', 'Consulta el inventario', 'products'], [Users, 'Usuarios', 'Gestiona accesos', 'users'], [ArrowLeftRight, 'Movimientos', 'Entradas y salidas', 'movements'], [FileSpreadsheet, 'Reportes', 'Exportaciones disponibles', 'reports']] as const;
  return <><Header section="PANEL DE CONTROL" title={`Hola, ${profile.nombre.split(' ')[0]}`} /><main className="page"><section className="hero"><p>Estado actual del inventario</p><h1>Hotel El Silencio del Campo</h1><span>Gestión móvil conectada a SIPRO</span></section>{error && <p className="error">{error}</p>}<section className="stats">{statsCards.map(([Icon, value, label]) => <article key={label}><Icon size={20} /><strong>{value}</strong><span>{label}</span></article>)}</section><section className="section-title"><p className="eyebrow">ACCESOS</p><h2>Gestión del sistema</h2></section><section className="quick-grid">{quick.map(([Icon, title, copy, screen]) => <button key={title} onClick={() => onScreen(screen)}><Icon size={25} /><strong>{title}</strong><span>{copy}</span></button>)}</section></main></>;
}

type MovementRow = { id: number; producto_nombre: string; tipo_movimiento: string; cantidad: number; fecha: string; nota?: string | null };

function Movements() {
  const [result, setResult] = useState<PageResult<MovementRow>>({ data: [], total: 0 });
  const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [type, setType] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [search, setSearch] = useState('');
  const [exportRequest, setExportRequest] = useState<ExportRequest | null>(null);
  function filtered() {
    let query = supabase.from('sipro_movimientos_stock').select('id,producto_nombre,tipo_movimiento,cantidad,fecha,nota', { count: 'exact' }).order('fecha', { ascending: false }).order('id', { ascending: false });
    if (type) query = query.eq('tipo_movimiento', type);
    if (from) query = query.gte('fecha', new Date(`${from}T00:00:00`).toISOString());
    if (to) { const end = new Date(`${to}T00:00:00`); end.setDate(end.getDate() + 1); query = query.lt('fecha', end.toISOString()); }
    if (search.trim()) query = query.ilike('producto_nombre', `%${search.trim()}%`);
    return query;
  }
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    const timer = window.setTimeout(() => { void (async () => {
      try {
        if (from && to && from > to) throw new Error('La fecha inicial debe ser anterior a la final.');
        const { data, error: failure, count } = await readWithRetry(() => filtered().range((page - 1) * pageSize, page * pageSize - 1));
        if (failure) throw failure;
        if (active) setResult({ data: (data ?? []) as MovementRow[], total: count ?? 0 });
      } catch (reason) { if (active) setError(message(reason)); }
      finally { if (active) setLoading(false); }
    })(); }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [page, type, from, to, search]);
  function requestExport() {
    setExportRequest({ title: 'Movimientos filtrados', filename: 'SIPRO_movimientos', load: async () => {
      const rows = await allRows<MovementRow>((a, b) => filtered().range(a, b));
      return { headers: ['ID', 'Producto', 'Tipo', 'Cantidad', 'Fecha', 'Nota'], rows: rows.map(r => [r.id, r.producto_nombre, r.tipo_movimiento, r.cantidad, new Date(r.fecha).toLocaleString('es-CR'), r.nota]) };
    } });
  }
  return <><Header section="HISTORIAL" title="Movimientos"/><main className="page with-floating-action">
    <div className="filter-grid">
      <label>Producto<input placeholder="Buscar producto" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/></label>
      <label>Tipo<select value={type} onChange={e => { setType(e.target.value); setPage(1); }}><option value="">Todos</option><option value="entrada">Entradas</option><option value="salida">Salidas</option><option value="ajuste">Ajustes</option></select></label>
      <label>Desde<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }}/></label>
      <label>Hasta<input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }}/></label>
    </div>
    {loading && <Loading>Cargando movimientos…</Loading>}{error && <p className="error" role="alert">{error}</p>}
    <section className="list">{result.data.map(row => <article className="movement" key={row.id}>
      <span className={row.tipo_movimiento === 'entrada' ? 'movement-icon entry' : 'movement-icon exit'}>{row.tipo_movimiento === 'entrada' ? <ArrowDownToLine size={18}/> : <ArrowLeftRight size={18}/>}</span>
      <div><strong>{row.producto_nombre}</strong><span>{row.tipo_movimiento} · {new Date(row.fecha).toLocaleString('es-CR')}</span></div>
      <b>{row.tipo_movimiento === 'entrada' ? '+' : row.tipo_movimiento === 'salida' ? '-' : ''}{row.cantidad}</b>
    </article>)}</section>
    {!loading && !error && !result.total && <Loading>No hay movimientos para estos filtros.</Loading>}
    <Pagination page={page} total={result.total} onPage={setPage}/>
    <button className="fab movement-fab" disabled={loading || !!error} onClick={requestExport}><Download size={19}/> Exportar</button>
  </main>{exportRequest && <ReportExport request={exportRequest} onClose={() => setExportRequest(null)}/>}</>;
}
function Reports() {
  const [request, setRequest] = useState<ExportRequest | null>(null);
  function openReport(kind: 'inventory' | 'movements') {
    if (kind === 'inventory') setRequest({ title: 'Inventario general', filename: 'SIPRO_inventario', load: async () => {
      const rows = await allRows<Product>((a, b) => supabase.from('sipro_productos').select('id,codigodebarra,nombre,precio,stock,stock_minimo,sipro_categorias(nombre)').eq('activo', true).order('id').range(a, b));
      return { headers: ['ID', 'Código', 'Producto', 'Categoría', 'Precio CRC', 'Existencias', 'Stock mínimo'], rows: rows.map(p => [p.id, p.codigodebarra, p.nombre, categoryName(p), p.precio, p.stock, p.stock_minimo]) };
    } });
    else setRequest({ title: 'Historial de movimientos', filename: 'SIPRO_movimientos', load: async () => {
      const rows = await allRows<MovementRow>((a, b) => supabase.from('sipro_movimientos_stock').select('id,producto_nombre,tipo_movimiento,cantidad,fecha,nota').order('id').range(a, b));
      return { headers: ['ID', 'Producto', 'Tipo', 'Cantidad', 'Fecha', 'Nota'], rows: rows.map(r => [r.id, r.producto_nombre, r.tipo_movimiento, r.cantidad, new Date(r.fecha).toLocaleString('es-CR'), r.nota]) };
    } });
  }
  return <><Header section="EXPORTACIONES" title="Reportes"/><main className="page">
    <section className="report-card"><FileSpreadsheet size={32}/><h2>Inventario general</h2><p>Productos activos, categorías, precios y existencias actuales.</p><button className="export-button" onClick={() => openReport('inventory')}><Download size={18}/> Exportar inventario</button></section>
    <section className="report-card"><ArrowLeftRight size={32}/><h2>Historial de movimientos</h2><p>Entradas, salidas y ajustes registrados.</p><button className="export-button" onClick={() => openReport('movements')}><Download size={18}/> Exportar historial</button></section>
  </main>{request && <ReportExport request={request} onClose={() => setRequest(null)}/>}</>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null); const [profile, setProfile] = useState<SiproProfile | null>(null); const [screen, setScreen] = useState<Screen>('dashboard'); const [ready, setReady] = useState(false);
  const [update, setUpdate] = useState<MobileUpdate | null>(null);
  useEffect(() => {
    let active = true;
    let checking = false;
    const check = () => {
      if (checking) return;
      checking = true;
      void checkMobileUpdate().then(result => {
        if (active) {
          setUpdate(result);
          if (result) void tryAutomaticInstall(result).catch(() => {});
        }
      }).catch(error => {
        if (import.meta.env.MODE === 'localdebug') console.warn('[SIPRO actualización local]', String(error));
      }).finally(() => { checking = false; });
    };
    check();
    const timer = window.setInterval(check, 60 * 60 * 1000);
    const resume = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', resume);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', resume); };
  }, []);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (await isSessionExpired()) { await supabase.auth.signOut({ scope: 'local' }); return; }
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (data.session) {
          const currentProfile = await profileFor(data.session.user.id);
          if (active) { setSession(data.session); setProfile(currentProfile); }
        }
      } catch { await supabase.auth.signOut({ scope: 'local' }); }
      finally { if (active) setReady(true); }
    })();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setSession(null); setProfile(null); setScreen('dashboard'); }
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!session) return;
    const activity = () => { void markActivity(); };
    window.addEventListener('pointerdown', activity); window.addEventListener('keydown', activity);
    return () => { window.removeEventListener('pointerdown', activity); window.removeEventListener('keydown', activity); };
  }, [session]);
  if (!ready) return null;
  const updateNotice = update && <aside className="mobile-update-notice" role="status">
    <span>Hay una actualización de SIPRO disponible · {update.version}</span>
    <button type="button" onClick={() => void installMobileUpdate(update).catch(() => {})}>Instalar</button>
    <button type="button" onClick={() => setUpdate(null)} aria-label="Cerrar aviso de actualización">×</button>
  </aside>;
  if (!session || !profile) return <>{updateNotice}<Login onAuthenticated={(next, nextProfile) => { void markActivity(); setSession(next); setProfile(nextProfile); }} /></>;
  const pages: Record<Exclude<Screen, 'users'>, ReactNode> = { dashboard: <Dashboard profile={profile} onScreen={setScreen} />, products: <Products role={profile.rol} />, movements: <Movements />, reports: <Reports /> };
  const navigation = [[LayoutDashboard, 'Inicio', 'dashboard'], [Package, 'Productos', 'products'], [ArrowLeftRight, 'Movimientos', 'movements'], [FileSpreadsheet, 'Reportes', 'reports']] as const;
  async function logout() { await supabase.auth.signOut(); await clearActivity(); }
  return <div className="app-shell">{updateNotice}<div className="app-content">{pages[screen as Exclude<Screen, 'users'>]}</div><nav>{navigation.map(([Icon, label, target]) => <button key={target} className={screen === target ? 'active' : ''} onClick={() => setScreen(target)}><Icon size={20} /><span>{label}</span></button>)}<button onClick={() => void logout()}><LogOut size={20} /><span>Salir</span></button></nav></div>;
}
