import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { X } from 'lucide-react';

export function MobileDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = App.addListener('backButton', () => closeRef.current());
    return () => { void listener.then(handle => handle.remove()); };
  }, []);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [onClose]);
  return <div className="modal-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="form-sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-heading"><h2>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={21}/></button></div>
      {children}
    </section>
  </div>;
}
