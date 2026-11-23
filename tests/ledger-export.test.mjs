import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
const output=await build({entryPoints:['src/ledger-export.ts'],bundle:true,write:false,format:'cjs',platform:'node',external:['exceljs']});
const generated=new URL('./.ledger-export-test.cjs',import.meta.url);
await writeFile(generated,output.outputFiles[0].text);
let ledgerWorkbook;try{({ledgerWorkbook}=createRequire(import.meta.url)(generated.pathname))}finally{await unlink(generated)}
const bytes=await ledgerWorkbook([{id:9,name:'=1+1',owner:'张三、李四',amount:1234.5,net:null,bad:false,note:'备注'}]);
const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(bytes);
const sheet=workbook.getWorksheet('回款台账');
assert.equal(sheet.rowCount,2);assert.equal(sheet.getCell('A2').value,1);
assert.equal(sheet.getCell('B2').value,'=1+1');assert.equal(sheet.getCell('B2').type,ExcelJS.ValueType.String);
assert.equal(sheet.getCell('F2').value,1234.5);assert.equal(sheet.getCell('F2').numFmt,'#,##0.00');
assert.equal(sheet.getCell('Q2').value,'备注');
console.log('PASS: XLSX round trip, row count, numbering, safe text, numeric amounts, notes');
