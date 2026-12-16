const { getSupabase } = require('./supabaseClient');
const { writeXlsx } = require('../helpers/xlsxExport');
const supabase = getSupabase();

async function exportarProductosExcel(rutaArchivo) {

  // Consulta los productos desde Supabase con categorías y movimientos
  const { data: productos, error } = await supabase
    .from('sipro_productos')
    .select(`
      id,
      codigodebarra,
      nombre,
      stock,
      categoria_id,
      stock_minimo,
      sipro_categorias(nombre),
      sipro_movimientos_stock(tipo_movimiento, cantidad)
    `);

  if (error) throw error;

  const columns = [
    { header: 'Código de Barra', key: 'codigodebarra', width: 25 },
    { header: 'Nombre', key: 'nombre', width: 30 },
    { header: 'Categoria', key: 'categoria', width: 30 },
    { header: 'Entradas', key: 'entradas', width: 15 },
    { header: 'Salidas', key: 'salidas', width: 15 },
    { header: 'Stock Actual', key: 'stock', width: 15 }
  ];

  // Agregar filas de productos
  const rows = productos.map(p => {
    // Obtener nombre de categoría
    const nombreCategoria = p.sipro_categorias ? p.sipro_categorias.nombre : 'Sin categoría';

    // Calcular entradas y salidas
    let entradas = 0;
    let salidas = 0;

    if (p.sipro_movimientos_stock && Array.isArray(p.sipro_movimientos_stock)) {
      p.sipro_movimientos_stock.forEach(mov => {
        if (mov.tipo_movimiento === 'entrada') {
          entradas += mov.cantidad;
        } else if (mov.tipo_movimiento === 'salida') {
          salidas += mov.cantidad;
        }
      });
    }

    return {
      codigodebarra: p.codigodebarra,
      nombre: p.nombre,
      categoria: nombreCategoria,
      entradas: entradas,
      salidas: salidas,
      stock: p.stock,
      stock_minimo: p.stock_minimo
    };
  });

  await writeXlsx(rutaArchivo, {
    sheetName: 'Inventario', columns, rows,
    styleForCell: (key, row) => {
      if (key !== 'stock') return 2;
      if (row.stock <= row.stock_minimo) return 3;
      if (row.stock <= row.stock_minimo + 5) return 4;
      return 5;
    }
  });
  console.log(`✅ Inventario generado en: ${rutaArchivo}`);
  return rutaArchivo;
}

module.exports = { exportarProductosExcel };
