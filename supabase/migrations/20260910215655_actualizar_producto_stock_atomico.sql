-- Permite editar los datos del producto y fijar el stock en una única transacción.
-- Todo cambio de stock deja un movimiento de tipo "ajuste" para conservar trazabilidad.
create or replace function public.sipro_actualizar_producto(
  p_producto_id bigint,
  p_codigodebarra text,
  p_nombre text,
  p_precio numeric,
  p_stock integer,
  p_categoria_id bigint,
  p_stock_minimo integer default 10
)
returns public.sipro_productos
language plpgsql
security definer
set search_path = ''
as $$
declare
  anterior public.sipro_productos;
  resultado public.sipro_productos;
begin
  if public.sipro_role() not in ('admin', 'encargado', 'inventario') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if p_producto_id is null
     or nullif(trim(p_codigodebarra), '') is null
     or nullif(trim(p_nombre), '') is null
     or p_precio is null or p_precio < 0
     or p_stock is null or p_stock < 0
     or p_categoria_id is null
     or p_stock_minimo is null or p_stock_minimo < 0 then
    raise exception 'Datos de producto inválidos' using errcode = '22023';
  end if;

  select * into anterior
    from public.sipro_productos
   where id = p_producto_id and activo
   for update;

  if not found then
    raise exception 'Producto inexistente o inactivo' using errcode = 'P0002';
  end if;

  update public.sipro_productos
     set codigodebarra = trim(p_codigodebarra),
         nombre = trim(p_nombre),
         precio = p_precio,
         stock = p_stock,
         categoria_id = p_categoria_id,
         stock_minimo = p_stock_minimo,
         actualizado_en = now()
   where id = anterior.id
   returning * into resultado;

  if resultado.stock <> anterior.stock then
    insert into public.sipro_movimientos_stock
      (producto_id, producto_nombre, tipo_movimiento, cantidad, usuario_id, nota)
    values
      (
        resultado.id,
        resultado.nombre,
        'ajuste',
        abs(resultado.stock - anterior.stock),
        auth.uid(),
        format('Ajuste desde edición: %s → %s', anterior.stock, resultado.stock)
      );
  end if;

  return resultado;
end;
$$;

revoke all on function public.sipro_actualizar_producto(bigint, text, text, numeric, integer, bigint, integer) from public, anon;
grant execute on function public.sipro_actualizar_producto(bigint, text, text, numeric, integer, bigint, integer) to authenticated, service_role;
