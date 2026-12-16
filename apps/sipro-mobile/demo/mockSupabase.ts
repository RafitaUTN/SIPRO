// Datos de demostración en memoria. Este módulo no realiza conexiones.
const categories = ['Bebidas', 'Alimentos', 'Limpieza', 'Amenidades', 'Cafetería'].map((nombre, i) => ({ id: i + 1, nombre, activo: true }));
const seed: [string, number, number, number][] = [
  ['Agua mineral 600 ml', 1, 850, 36], ['Café de la casa 250 g', 5, 4200, 18],
  ['Jugo de naranja 1 L', 1, 2100, 8], ['Mermelada de fresa', 2, 1850, 24],
  ['Jabón de manos', 3, 1450, 7], ['Champú de hotel', 4, 980, 48],
  ['Té verde caja', 5, 2300, 15], ['Galletas de avena', 2, 1250, 32],
  ['Detergente líquido', 3, 3100, 12], ['Crema corporal', 4, 1750, 9],
  ['Agua sin gas 1 L', 1, 1100, 42], ['Chocolate artesanal', 2, 2850, 21],
  ['Café molido 500 g', 5, 6800, 16], ['Limpiador multiuso', 3, 2600, 6],
  ['Acondicionador de hotel', 4, 1050, 29], ['Limonada 600 ml', 1, 1350, 19]
];
const products = seed.map(([nombre, categoria_id, precio, stock], i) => ({
  id: i + 1, nombre, categoria_id, precio, stock, stock_minimo: 10,
  codigodebarra: '7441000' + String(i + 1).padStart(6, '0'), activo: true
}));
const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
const movements = Array.from({ length: 18 }, (_, i) => {
  const product = products[i % products.length];
  return { id: i + 1, producto_id: product.id, producto_nombre: product.nombre,
    tipo_movimiento: i % 3 === 0 ? 'salida' : 'entrada', cantidad: 2 + i % 8,
    fecha: new Date(Math.max(todayStart.getTime(), Date.now() - (i * 5 + 1) * 3600000)).toISOString(), nota: i % 2 ? 'Recepción de mercancía' : 'Movimiento de inventario' };
});
const users = [{ id: 1, auth_user_id: 'demo-user', nombre: 'Valeria Mora', email: 'demo@sipro.local', rol: 'admin', activo: true }];
const tables: Record<string, Record<string, any>[]> = {
  sipro_categorias: categories, sipro_productos: products, sipro_movimientos_stock: movements, sipro_usuarios: users
};
const session = { user: { id: 'demo-user', email: 'demo@sipro.local' }, access_token: 'demo', refresh_token: 'demo' };
let signedIn = false;
const listeners = new Set<(event: string, session: unknown) => void>();
function announce(event: string) { listeners.forEach(listener => listener(event, signedIn ? session : null)); }
function decorate(table: string, row: Record<string, any>) {
  if (table === 'sipro_productos') return { ...row, sipro_categorias: categories.find(c => c.id === row.categoria_id) || null };
  return { ...row };
}

class Query {
  private filters: ((row: Record<string, any>) => boolean)[] = [];
  private sorting: { field: string; ascending: boolean }[] = [];
  private start = 0;
  private end = Infinity;
  private head = false;
  private operation = 'read';
  private changes: Record<string, any> = {};
  private one = false;
  private optional = false;
  constructor(private table: string) {}
  select(_fields?: string, options?: { head?: boolean }) { this.head = !!options?.head; return this; }
  eq(field: string, value: unknown) { this.filters.push(r => r[field] === value); return this; }
  gte(field: string, value: string) { this.filters.push(r => r[field] >= value); return this; }
  lt(field: string, value: string) { this.filters.push(r => r[field] < value); return this; }
  ilike(field: string, value: string) {
    const term = value.replace(/^%|%$/g, '').toLocaleLowerCase();
    this.filters.push(r => String(r[field] ?? '').toLocaleLowerCase().includes(term)); return this;
  }
  or(value: string) {
    const clauses = value.split(',').map(part => {
      const match = part.match(/^(\w+)\.ilike\.%(.*)%$/);
      return match ? { field: match[1], term: match[2].toLocaleLowerCase() } : null;
    }).filter(Boolean) as { field: string; term: string }[];
    this.filters.push(r => clauses.some(c => String(r[c.field] ?? '').toLocaleLowerCase().includes(c.term))); return this;
  }
  order(field: string, options?: { ascending?: boolean }) { this.sorting.push({ field, ascending: options?.ascending !== false }); return this; }
  range(start: number, end: number) { this.start = start; this.end = end; return this; }
  limit(n: number) { this.end = n - 1; return this; }
  update(changes: Record<string, any>) { this.operation = 'update'; this.changes = changes; return this; }
  delete() { this.operation = 'delete'; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; this.optional = true; return this; }
  private execute() {
    const table = tables[this.table] || [];
    let rows = table.filter(row => this.filters.every(filter => filter(row)));
    const count = rows.length;
    if (this.operation === 'update') {
      if (this.changes.codigodebarra && table.some(r => r.codigodebarra === this.changes.codigodebarra && !rows.includes(r)))
        return { data: null, error: { code: '23505', message: 'Código ya registrado.' }, count: 0 };
      rows.forEach(row => Object.assign(row, this.changes));
    }
    if (this.operation === 'delete') rows.forEach(row => table.splice(table.indexOf(row), 1));
    rows = [...rows].sort((a, b) => {
      for (const sort of this.sorting) {
        const cmp = String(a[sort.field] ?? '').localeCompare(String(b[sort.field] ?? ''), 'es', { numeric: true });
        if (cmp) return sort.ascending ? cmp : -cmp;
      }
      return 0;
    }).slice(this.start, this.end + 1).map(row => decorate(this.table, row));
    if (this.one) {
      if (!rows.length && this.optional) return { data: null, error: null, count };
      if (rows.length !== 1) return { data: null, error: { message: 'Registro no encontrado.' }, count };
      return { data: rows[0], error: null, count };
    }
    return { data: this.head ? null : rows, error: null, count };
  }
  then(resolve: (value: any) => unknown, reject?: (reason: unknown) => unknown) {
    return Promise.resolve().then(() => this.execute()).then(resolve, reject);
  }
}

export const supabase = {
  from(table: string) { return new Query(table); },
  auth: {
    async getSession() { return { data: { session: signedIn ? session : null }, error: null }; },
    async signInWithPassword(credentials: { email: string; password: string }) {
      if (credentials.email !== 'demo@sipro.local' || credentials.password !== 'Demo1234')
        return { data: { session: null, user: null }, error: new Error('Invalid login credentials') };
      signedIn = true; announce('SIGNED_IN');
      return { data: { session, user: session.user }, error: null };
    },
    async signOut() { signedIn = false; announce('SIGNED_OUT'); return { error: null }; },
    onAuthStateChange(listener: (event: string, session: unknown) => void) {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe() { listeners.delete(listener); } } } };
    }
  },
  async rpc(name: string, args: Record<string, any>) {
    if (name === 'sipro_crear_producto') {
      if (products.some(p => p.codigodebarra === args.p_codigodebarra)) return { data: null, error: { code: '23505', message: 'Código ya registrado.' } };
      const id = Math.max(0, ...products.map(p => p.id)) + 1;
      const product = { id, codigodebarra: args.p_codigodebarra, nombre: args.p_nombre, precio: args.p_precio,
        stock: args.p_stock, stock_minimo: args.p_stock_minimo, categoria_id: args.p_categoria_id, activo: true };
      products.push(product); return { data: product, error: null };
    }
    if (name === 'sipro_ajustar_stock') {
      const product = products.find(p => p.id === args.p_producto_id);
      if (!product || (args.p_tipo === 'salida' && product.stock < args.p_cantidad))
        return { data: null, error: { message: 'Stock insuficiente.' } };
      product.stock += args.p_tipo === 'entrada' ? args.p_cantidad : -args.p_cantidad;
      movements.unshift({ id: Math.max(0, ...movements.map(m => m.id)) + 1, producto_id: product.id,
        producto_nombre: product.nombre, tipo_movimiento: args.p_tipo, cantidad: args.p_cantidad,
        fecha: new Date().toISOString(), nota: 'Registro de stock' });
      return { data: product, error: null };
    }
    return { data: null, error: { message: 'Operación no disponible.' } };
  }
};
