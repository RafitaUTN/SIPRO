import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isNetworkError } from '../lib/errors';

export const pageSize = 10;
export function Header({ title, section }: { title: string; section: string }) {
  const [connection, setConnection] = useState('Conectando…');
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const { error } = await supabase.from('sipro_categorias').select('id', { head: true }).limit(1);
        if (active) setConnection(error ? (isNetworkError(error) ? 'Sin conexión' : 'Error de acceso') : 'Conectado');
      } catch { if (active) setConnection('Sin conexión'); }
    }
    const resume = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    const timer = window.setInterval(resume, 30000);
    document.addEventListener('visibilitychange', resume);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', resume); };
  }, []);
  return <header className="topbar"><img src="/logo-hotel.png" alt=""/><div><p className="eyebrow">{section}</p><strong>{title}</strong></div><span className="connection" role="status">● {connection}</span></header>;
}
export function Pagination({ page, total, onPage }: { page: number; total: number; onPage: (next: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="pagination"><span>Página {page} de {pages} · {total} registros</span><div>
    <button disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft size={18}/></button>
    <button disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Página siguiente"><ChevronRight size={18}/></button>
  </div></div>;
}
export function Loading({ children }: { children: ReactNode }) { return <p className="muted loading">{children}</p>; }
