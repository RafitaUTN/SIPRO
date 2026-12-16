import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { createReportFile } from '../src/lib/reportData.ts';

test('CSV conserva Unicode y escapa fórmulas y comillas', () => {
  const csv = createReportFile('csv', {
    headers: ['Producto', 'Cantidad'],
    rows: [['=SUM(A1)', -2], ['Café "molido"', 4], ['  @SUM(A1)', null]]
  });
  assert.equal(csv, '\ufeff"Producto";"Cantidad"\r\n"\'=SUM(A1)";"-2"\r\n"Café ""molido""";"4"\r\n"\'  @SUM(A1)";""');
});

test('Excel contiene una hoja válida con números y texto XML escapado', () => {
  const bytes = createReportFile('xlsx', {
    headers: ['Producto', 'Stock'],
    rows: [['Café & té <especial>', 12], ['=1+1', 0]]
  });
  assert.ok(bytes instanceof Uint8Array);
  const files = unzipSync(bytes);
  assert.ok(files['[Content_Types].xml']);
  assert.ok(files['xl/workbook.xml']);
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.match(sheet, /Café &amp; té &lt;especial&gt;/);
  assert.match(sheet, /<c r="B2"><v>12<\/v><\/c>/);
  assert.match(sheet, /t="inlineStr".*=1\+1/);
  assert.doesNotMatch(sheet, /<f>/);
});
