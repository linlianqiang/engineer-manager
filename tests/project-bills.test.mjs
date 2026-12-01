import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const output=await build({entryPoints:['src/project-bills.ts'],bundle:true,write:false,format:'cjs',platform:'node'});
const generated=new URL('./.project-bills-test.cjs',import.meta.url);
await writeFile(generated,output.outputFiles[0].text);
let generateProjectBills,settlementMonths;
try{({generateProjectBills,settlementMonths}=createRequire(import.meta.url)(generated.pathname))}finally{await unlink(generated)}
const project={id:10,name:'测试',contractStart:'2024-01-31',contractEnd:'2025-01-30',contractAmount:100};
for(const [method,n] of [['月付',1],['季度付款',3],['半年先付',6],['半年后付',6],['一年先付',12],['年度付款',12]])assert.equal(settlementMonths(method),n);
assert.equal(settlementMonths('其他'),undefined);
for(const months of [1,3,6,12]){
 const rows=generateProjectBills({...project,settlement:'季度付款'},months);
 assert.equal(rows.length,12/months);
 assert.equal(rows[0].start,project.contractStart);
 assert.equal(rows.at(-1).end,project.contractEnd);
 assert.equal(rows.reduce((sum,r)=>sum+Math.round(r.amount*100),0),10000);
 for(let i=1;i<rows.length;i++)assert.equal(new Date(rows[i].start)-new Date(rows[i-1].end),86400000);
}
const monthly=generateProjectBills(project,1);
assert.equal(monthly[0].end,'2024-02-28');
assert.equal(monthly[1].start,'2024-02-29');
assert.equal(monthly[0].amount,8.33);
assert.equal(monthly.at(-1).amount,8.37);
const tail=generateProjectBills({...project,contractStart:'2024-01-01',contractEnd:'2024-04-15'},3);
assert.equal(tail.length,2);assert.equal(tail[1].start,'2024-04-01');assert.equal(tail[1].end,'2024-04-15');assert.equal(tail[1].amount,50);
assert.equal(generateProjectBills({...project,contractEnd:project.contractStart},1).length,1);
assert.throws(()=>generateProjectBills({...project,contractEnd:'2023-01-01'},3));
assert.throws(()=>generateProjectBills(project,0));
console.log('PASS: settlement periods, leap year, month-end continuity, partial period, equal amounts and rounding');
