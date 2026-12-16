import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react';
import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { supabase } from '../lib/supabase';
import { readWithRetry, userMessage } from '../lib/errors';
import type { Product, Role } from '../types';
import { Header, Loading, Pagination, pageSize } from './Shared';
import { MobileDialog } from './MobileDialog';

type ManagedProduct = Product & { categoria_id: number; activo: boolean };
type FormValues = { nombre: string; codigodebarra: string; precio: string; categoria_id: string; stock: string; stock_minimo: string };
type View = 'actions' | 'form' | 'duplicate' | 'stock' | 'delete' | null;
const emptyForm = (): FormValues => ({ nombre: '', codigodebarra: '', precio: '', categoria_id: '', stock: '0', stock_minimo: '10' });
const fields = 'id,codigodebarra,nombre,precio,stock,stock_minimo,categoria_id,activo,sipro_categorias(nombre)';
const categoryName = (p: Product) => Array.isArray(p.sipro_categorias) ? p.sipro_categorias[0]?.nombre ?? 'Sin categoría' : p.sipro_categorias?.nombre ?? 'Sin categoría';
const currency = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 2 });

export function Products({ role }: { role: Role }) {
  const canWrite = ['admin', 'encargado', 'inventario'].includes(role);
  const [result, setResult] = useState<{ data: ManagedProduct[]; total: number }>({ data: [], total: 0 });
  const [categories, setCategories] = useState<{ id: number; nombre: string }[]>([]);
  const [search, setSearch] = useState(''); const [category, setCategory] = useState(''); const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [view, setView] = useState<View>(null); const [selected, setSelected] = useState<ManagedProduct | null>(null);
  const [duplicate, setDuplicate] = useState<ManagedProduct | null>(null); const [editing, setEditing] = useState<ManagedProduct | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm); const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false); const [scanning, setScanning] = useState(false);
  const [stockType, setStockType] = useState<'entrada' | 'salida'>('entrada'); const [quantity, setQuantity] = useState('');

  useEffect(() => {
    let active = true;
    void readWithRetry(() => supabase.from('sipro_categorias').select('id,nombre').eq('activo', true).order('nombre')).then(({ data, error: failure }) => {
      if (!active) return;
      if (failure) setError(userMessage(failure)); else setCategories(data ?? []);
    }).catch(reason => { if (active) setError(userMessage(reason)); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    const timer = window.setTimeout(() => { void (async () => {
      try {
        const { data, error: failure, count } = await readWithRetry(() => {
          let q = supabase.from('sipro_productos').select(fields, { count: 'exact' }).eq('activo', true).order('id').range((page - 1) * pageSize, page * pageSize - 1);
          const term = search.trim().replace(/[,().%]/g, ' ').slice(0, 100);
          if (term) q = q.or(`nombre.ilike.%${term}%,codigodebarra.ilike.%${term}%`);
          if (category) q = q.eq('categoria_id', Number(category));
          return q;
        });
        if (failure) throw failure;
        if (active) setResult({ data: (data ?? []) as ManagedProduct[], total: count ?? 0 });
      } catch (reason) { if (active) setError(userMessage(reason)); }
      finally { if (active) setLoading(false); }
    })(); }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [page, search, category, refresh]);

  function close() { if (!busy && !scanning) { setView(null); setFormError(''); } }
  function changed() { setRefresh(n => n + 1); setView(null); setFormError(''); }
  function openNew() { setEditing(null); setForm(emptyForm()); setFormError(''); setView('form'); }
  function openEdit(p: ManagedProduct) {
    setEditing(p); setForm({ nombre: p.nombre, codigodebarra: p.codigodebarra, precio: String(p.precio), categoria_id: String(p.categoria_id), stock: String(p.stock), stock_minimo: String(p.stock_minimo) });
    setFormError(''); setView('form');
  }
  async function findCode(code: string) {
    const { data, error: failure } = await readWithRetry(() => supabase.from('sipro_productos').select(fields).eq('codigodebarra', code).maybeSingle());
    if (failure) throw failure;
    return data as ManagedProduct | null;
  }
  async function checkCode(code: string) {
    const found = await findCode(code);
    if (found && found.id !== editing?.id) { setDuplicate(found); setView('duplicate'); return false; }
    return true;
  }
  async function scan(target: 'search' | 'form') {
    if (scanning) return;
    setScanning(true); setFormError(''); setError('');
    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.Code128], autoZoom: true });
      const code = barcodes[0]?.rawValue?.trim();
      if (!code) return;
      if (target === 'search') { setSearch(code); setPage(1); }
      else { setForm(current => ({ ...current, codigodebarra: code })); await checkCode(code); }
    } catch (reason) { if (target === 'form') setFormError(userMessage(reason)); else setError(userMessage(reason)); }
    finally { setScanning(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault(); setFormError('');
    const nombre = form.nombre.trim(); const code = form.codigodebarra.trim();
    const price = Number(form.precio), stock = Number(form.stock), minimum = Number(form.stock_minimo);
    if (!nombre || !code || nombre.length > 150 || code.length > 100 || !form.precio || !Number.isFinite(price) || price < 0 || !form.stock || !Number.isSafeInteger(stock) || stock < 0 || !form.stock_minimo || !Number.isSafeInteger(minimum) || minimum < 0 || !categories.some(c => c.id === Number(form.categoria_id))) {
      setFormError('Revisa el nombre, código, categoría, precio y cantidades.'); return;
    }
    setBusy(true);
    try {
      if (!await checkCode(code)) return;
      if (editing) {
        const { data, error: failure } = await supabase.from('sipro_productos').update({ nombre, codigodebarra: code, precio: price, categoria_id: Number(form.categoria_id), stock_minimo: minimum, activo: true, actualizado_en: new Date().toISOString() }).eq('id', editing.id).select('id').single();
        if (failure || !data) throw failure ?? new Error('No se pudo actualizar el producto.');
      } else {
        const { error: failure } = await supabase.rpc('sipro_crear_producto', { p_codigodebarra: code, p_nombre: nombre, p_precio: price, p_stock: stock, p_categoria_id: Number(form.categoria_id), p_stock_minimo: minimum });
        if (failure) throw failure;
      }
      setPage(1); changed();
    } catch (reason) {
      if (typeof reason === 'object' && reason && 'code' in reason && reason.code === '23505') {
        try { if (!await checkCode(code)) return; } catch { /* Se conserva el error original. */ }
        setFormError('Ese código de barras ya está registrado.');
      } else setFormError(userMessage(reason));
    } finally { setBusy(false); }
  }
  function openStock(type: 'entrada' | 'salida') { setStockType(type); setQuantity(''); setFormError(''); setView('stock'); }
  async function moveStock(event: FormEvent) {
    event.preventDefault(); if (!selected) return;
    const amount = Number(quantity);
    if (!Number.isSafeInteger(amount) || amount <= 0) { setFormError('Ingresa una cantidad entera mayor que cero.'); return; }
    if (stockType === 'salida' && amount > selected.stock) { setFormError('La cantidad supera las existencias disponibles.'); return; }
    setBusy(true); setFormError('');
    try {
      const { error: failure } = await supabase.rpc('sipro_ajustar_stock', { p_producto_id: selected.id, p_cantidad: amount, p_tipo: stockType });
      if (failure) throw failure; changed();
    } catch (reason) { setFormError(userMessage(reason)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!selected || role !== 'admin') return;
    setBusy(true); setFormError('');
    try {
      const { data, error: failure } = await supabase.from('sipro_productos').delete().eq('id', selected.id).select('id').maybeSingle();
      if (failure || !data) throw failure ?? new Error('No tienes permiso para eliminar este producto.');
      changed();
    } catch (reason) { setFormError(userMessage(reason)); } finally { setBusy(false); }
  }
  return <><Header section="INVENTARIO" title="Productos"/><main className="page with-floating-action">
    <div className="search-row"><label className="search"><Search size={18}/><input placeholder="Buscar por nombre o código" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/></label>
      <button className="scan-button" disabled={scanning} onClick={() => void scan('search')} aria-label="Escanear para buscar"><ScanBarcode size={22}/></button></div>
    <label className="filter-label">Categoría<select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option value="">Todas las categorías</option>{categories.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
    {loading && <Loading>Cargando productos…</Loading>}{error && <p className="error" role="alert">{error}</p>}
    <section className="list">{result.data.map(p => <button className="product product-row" key={p.id} onClick={() => { setSelected(p); setFormError(''); setView('actions'); }}>
      <div><strong>{p.nombre}</strong><span>{categoryName(p)} · {p.codigodebarra}</span><small>{currency.format(p.precio)}</small></div>
      <div className={p.stock <= p.stock_minimo ? 'stock low' : 'stock'}><strong>{p.stock}</strong><span>en stock</span></div>
    </button>)}</section>
    {!loading && !error && !result.total && <Loading>No se encontraron productos.</Loading>}
    <Pagination page={page} total={result.total} onPage={setPage}/>
    {canWrite && <button className="fab product-fab" onClick={openNew}><Plus size={19}/> Agregar producto</button>}
  </main>
  {view === 'actions' && selected && <MobileDialog title={selected.nombre} onClose={close}>
    <p>{categoryName(selected)} · {selected.codigodebarra}</p><p>Existencias actuales · {selected.stock}</p>
    {canWrite ? <div className="dialog-actions product-action-grid">
      <button onClick={() => openEdit(selected)}><Pencil size={24}/><span>Editar producto</span></button>
      <button onClick={() => openStock('entrada')}><ArrowDownToLine size={24}/><span>Registrar entrada</span></button>
      <button onClick={() => openStock('salida')}><ArrowUpFromLine size={24}/><span>Registrar salida</span></button>
      {role === 'admin' && <button className="danger" onClick={() => setView('delete')}><Trash2 size={24}/><span>Eliminar producto</span></button>}
    </div> : <p className="muted">Tu rol tiene acceso de consulta.</p>}
  </MobileDialog>}
  {view === 'duplicate' && duplicate && <MobileDialog title="Código ya registrado" onClose={() => setView('form')}>
    <p>El código {duplicate.codigodebarra} ya existe en el inventario como <strong>{duplicate.nombre}</strong>{!duplicate.activo && ' (inactivo)'}.</p>
    <p>¿Deseas editar ese producto?</p><div className="dialog-actions"><button onClick={() => setView('form')}>Volver</button><button className="primary" onClick={() => openEdit(duplicate)}>Editar existente</button></div>
  </MobileDialog>}
  {view === 'form' && <MobileDialog title={editing ? 'Editar producto' : 'Nuevo producto'} onClose={close}>
    <form onSubmit={save}>
      <label>Nombre<input required maxLength={150} value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })}/></label>
      <div className="barcode-field"><label>Código de barras<input required maxLength={100} value={form.codigodebarra} onChange={e => setForm({ ...form, codigodebarra: e.target.value })}/></label>
        <button type="button" className="scan-button" disabled={scanning || busy} onClick={() => void scan('form')} aria-label="Escanear código para el producto"><ScanBarcode size={22}/></button></div>
      <label>Precio (₡)<input required type="number" min="0" step="0.01" value={form.precio} onChange={e => setForm({ ...form, precio: e.target.value })}/></label>
      <label>Categoría<select required value={form.categoria_id} onChange={e => setForm({ ...form, categoria_id: e.target.value })}><option value="">Selecciona una categoría</option>{categories.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
      <div className="form-columns"><label>Existencias<input required type="number" min="0" step="1" readOnly={!!editing} value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}/></label>
        <label>Stock mínimo<input required type="number" min="0" step="1" value={form.stock_minimo} onChange={e => setForm({ ...form, stock_minimo: e.target.value })}/></label></div>
      {editing && <p className="muted">Usa Entrada o Salida para cambiar las existencias.</p>}
      {formError && <p className="error" role="alert">{formError}</p>}
      <button className="primary" disabled={busy || scanning}>{busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar producto'}</button>
    </form>
  </MobileDialog>}
  {view === 'stock' && selected && <MobileDialog title={`Registrar ${stockType}`} onClose={close}><p>{selected.nombre} · {selected.stock} disponibles</p>
    <form onSubmit={moveStock}><label>Cantidad<input type="number" min="1" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)}/></label>
      {formError && <p className="error" role="alert">{formError}</p>}<button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Confirmar movimiento'}</button></form></MobileDialog>}
  {view === 'delete' && selected && <MobileDialog title="Eliminar producto" onClose={close}><p>¿Deseas eliminar <strong>{selected.nombre}</strong> del inventario?</p>
    {formError && <p className="error" role="alert">{formError}</p>}<div className="dialog-actions"><button disabled={busy} onClick={() => setView('actions')}>Cancelar</button><button className="danger" disabled={busy} onClick={() => void remove()}>Eliminar</button></div></MobileDialog>}
  </>;
}
