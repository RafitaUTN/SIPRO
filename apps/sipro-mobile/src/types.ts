export type Role = 'admin' | 'encargado' | 'inventario' | 'consulta';

export interface SiproProfile {
  id: number;
  auth_user_id: string;
  nombre: string;
  email: string;
  rol: Role;
  activo: boolean;
}

export interface Product {
  id: number;
  codigodebarra: string;
  nombre: string;
  precio: number;
  stock: number;
  stock_minimo: number;
  sipro_categorias: { nombre: string } | { nombre: string }[] | null;
}
