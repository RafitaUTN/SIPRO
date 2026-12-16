const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { unzipSync, strFromU8 } = require('fflate');
const { writeXlsx } = require('../../SRC/helpers/xlsxExport');

test('los reportes XLSX son autocontenidos, filtrables y no dependen de ExcelJS', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'sipro-xlsx-'));
  const file = path.join(directory, 'inventario.xlsx');
  try {
    await writeXlsx(file, {
      sheetName: 'Inventario',
      columns: [{ header: 'Producto', key: 'producto', width: 30 }, { header: 'Stock', key: 'stock', width: 15 }],
      rows: [{ producto: 'Café & azúcar', stock: 7 }],
      styleForCell: key => key === 'stock' ? 5 : 2
    });
    const archive = unzipSync(new Uint8Array(await fs.readFile(file)));
    const sheet = strFromU8(archive['xl/worksheets/sheet1.xml']);
    const workbook = strFromU8(archive['xl/workbook.xml']);
    assert.match(workbook, /sheet name="Inventario"/);
    assert.match(sheet, /<pane ySplit="1"/);
    assert.match(sheet, /<autoFilter ref="A1:B2"/);
    assert.match(sheet, /Café &amp; azúcar/);
    assert.match(sheet, /<v>7<\/v>/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
