import { ArrowLeft } from 'lucide-react';
import { Header } from '../src/components/Shared';

export function DemoUsers({ onBack }: { onBack: () => void }) {
  return <><Header section="ADMINISTRACIÓN" title="Usuarios"/><main className="page">
    <section className="section-title"><p className="eyebrow">ACCESOS</p><h2>Usuarios del sistema</h2></section>
    <section className="list"><article className="person"><span className="avatar">VM</span><div><strong>Valeria Mora</strong><span>Administración</span></div><small>admin</small></article></section>
    <button className="export-button" onClick={onBack}><ArrowLeft size={18}/> Volver al inicio</button>
  </main></>;
}
