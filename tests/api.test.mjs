import {build} from 'esbuild';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const storage=new Map();let calls=[],handler;
const built=await build({entryPoints:['src/api.ts'],bundle:true,write:false,format:'cjs',platform:'node',plugins:[{name:'auth-test',setup(b){b.onResolve({filter:/^\.\/auth$/},()=>({path:'auth',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const apiMode=true;export const getSession=()=>({name:"tester",permissions:["projects.view","ledger.view","ledger.tab.all","ledger.tab.unpaid","ledger.tab.due","personnel.view","base.view","access.view"]});export const apiFetch=(...args)=>globalThis.fakeFetch(...args);',loader:'js'}))}}]});
const ctx={URLSearchParams,module:{exports:{}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fakeFetch:async(path,options)=>{calls.push({path,...options});return handler(path,options)}};vm.runInNewContext(built.outputFiles[0].text,ctx);const {request,loadListPage,persist}=ctx.module.exports;
const response=data=>({ok:true,json:async()=>({code:200,data})});
handler=()=>({ok:true,json:async()=>({code:409,message:'冲突'})});await assert.rejects(request('/api/test'),/冲突/);
handler=()=>({ok:false,status:403,json:async()=>({message:'权限不足'})});await assert.rejects(request('/api/test'),/权限不足/);
handler=p=>response(p.includes('page=1&')?{items:[{id:1}],total:2}:{items:[{id:2}],total:2});calls=[];assert.equal((await loadListPage('/api/projects/page')).items.length,1);assert.equal(calls.length,1);assert.ok(calls[0].path.includes('page=1&'));await loadListPage('/api/projects/page',2,10);assert.ok(calls[1].path.includes('page=2&size=10')); 
const empty={projects:[],bills:[],receipts:[],personnel:[],roles:[],accounts:[],masters:{property:[],company:[],owner:[]}};
const before={...empty,projects:[{id:8,name:'原名',category:'总公司',contractNo:'C1',contactPerson:'原联系人'}]};
calls=[];handler=(p,o)=>response(o.method==='GET'?{...before.projects[0],contactPerson:'服务端新联系人',sourceRaw:'导入原文'}:{});
await persist(before,{...before,projects:[{...before.projects[0],name:'新名'}]});const put=calls.find(c=>c.method==='PUT');const body=JSON.parse(put.body);assert.equal(body.name,'新名');assert.equal(body.contactPerson,'服务端新联系人');assert.equal(body.contractNo,'C1');assert.equal('sourceRaw'in body,false);assert.equal(put.path,'/api/projects/8');
calls=[];await persist(empty,{...empty,projects:[{id:-1,draft:true,name:''}]});assert.equal(calls.length,0);assert.ok(storage.get('gangan-api-tester-drafts').includes('draft'));
calls=[];handler=()=>response({id:9});await persist({...empty,projects:[{id:-1,draft:true,name:'暂存'}]},{...empty,projects:[{id:-1,draft:false,name:'正式',category:'总公司'}]});assert.equal(calls[0].method,'POST');assert.equal(calls[0].path,'/api/projects');assert.equal(storage.get('gangan-api-tester-drafts'),'[]');
calls=[];const person={id:2,name:'旧负责人',role:'负责人'};handler=()=>response(person);await persist({...before,personnel:[person]},{...before,personnel:[{...person,name:'新负责人'}],projects:[{...before.projects[0],owner:'新负责人'}]});assert.equal(calls.filter(c=>c.method==='PUT').length,1);assert.equal(calls.at(-1).path,'/api/personnel/2');
calls=[];const bill={id:5,name:'历史账期',projectId:null,amount:10,status:'未知'};handler=()=>response({...bill,sourceRaw:'original'});await persist({...empty,bills:[bill]},{...empty,bills:[{...bill,amount:20}]});assert.equal(JSON.parse(calls.at(-1).body).projectId,null);
console.log('PASS: business errors, HTTP errors, pagination, full PUT preservation, local drafts, draft promotion, linked rename transaction, unlinked bill edit');

const {loadState}=ctx.module.exports;
calls=[];handler=p=>response(p.includes('/page?')?{items:[{id:1,owner:'负责人'}],total:1}:[]);
const first=loadState('projects'),second=loadState('projects');
assert.equal(first,second);
await Promise.all([first,second]);
assert.deepEqual(calls.map(c=>c.path).sort(),['/api/master-data','/api/master-data?type=region','/api/personnel','/api/projects/page?category='+encodeURIComponent('总公司')+'&page=1&size=20'].sort());
calls=[];await loadState('projects');assert.equal(calls.length,1);assert.ok(calls[0].path.startsWith('/api/projects/page?'));
calls=[];handler=()=>({ok:false,status:500,json:async()=>({message:'加载失败'})});
await assert.rejects(loadState('access'),/加载失败/);
handler=()=>response([]);await loadState('access');
assert.equal(calls.filter(c=>c.path==='/api/accounts').length,2);
console.log('PASS: page-scoped loading, concurrent load deduplication, refresh and retry');

calls=[];handler=p=>response(p.includes('/page?')?{items:[{id:314,name:'合作项目',category:'合作挂靠项目'}],total:84}:[]);
const partner=await loadState('projects','name=合作&category=合作挂靠项目&page=2&size=10');
assert.equal(partner.projectTotal,84);assert.equal(partner.projects[0].category,'合作挂靠项目');
assert.equal(calls.filter(c=>c.path.includes('/projects/page')).length,1);
assert.ok(calls.some(c=>c.path==='/api/projects/page?name=合作&category=合作挂靠项目&page=2&size=10'));
console.log('PASS: category query, requested page only, backend total');

ctx.module.exports.clearReferenceCache();calls=[];handler=p=>response(p.includes('/page?')?{items:[],total:0}:p.includes('type=region')?[{id:91,name:'台商',type:'region'}]:[]);
const regional=await loadState('base');assert.equal(regional.masters.region[0],'台商');
calls=[];handler=()=>response({});await persist(regional,{...regional,masters:{...regional.masters,region:['泉州台商']}});
assert.equal(calls[0].path,'/api/master-data/91');assert.equal(calls[0].method,'PUT');assert.equal(JSON.parse(calls[0].body).type,'region');
console.log('PASS: region loading and maintenance');
calls=[];handler=p=>response(p.startsWith('/api/bills?')?{items:[{id:5103,name:'销售福建公司泉州油库'}],total:2574,page:1,size:20}:p.includes('/page?')?{items:[],total:0}:[]);
const ledger=await loadState('ledger');assert.equal(ledger.billTotal,2574);assert.equal(ledger.bills.length,1);assert.ok(calls.some(c=>c.path==='/api/bills?page=1&size=20&tab=all'));
calls=[];await loadState('ledger',undefined,'page=2&size=20&tab=all&owner=张三');assert.equal(calls.filter(c=>c.path.startsWith('/api/bills?')).length,1);assert.ok(calls.some(c=>c.path==='/api/bills?page=2&size=20&tab=all&owner=张三'));
console.log('PASS: ledger default page size, backend total, requested page and filters');

calls=[];await loadState('ledger',undefined,'page=3&size=20&tab=all');
assert.deepEqual(calls.map(c=>c.path),['/api/bills?page=3&size=20&tab=all']);
calls=[];await loadState('projects');assert.equal(calls.length,1);assert.ok(calls[0].path.startsWith('/api/projects/page?'));
console.log('PASS: cached references, one list request per query, no project prefetch on ledger');

// Editing either note must retain the other note from fresh project details.
const noteProject={id:88,name:'备注项目',note:'历史续约备注',paymentNote:'付款备注',contractEnd:'2026-12-31'};
for(const [field,value,other] of [['paymentNote','更新付款备注','note'],['note','','paymentNote']]){
 calls=[];handler=(p,o)=>response(o.method==='GET'?{...noteProject,[other]:'服务端最新备注',contact:'保留联系人'}:{});
 await persist({...empty,projects:[noteProject]},{...empty,projects:[{...noteProject,[field]:value}]});
 assert.equal(calls[0].method,'GET');assert.equal(calls[0].path,'/api/projects/88');
 const saved=JSON.parse(calls[1].body);assert.equal(calls[1].method,'PUT');assert.equal(saved[field],value);assert.equal(saved[other],'服务端最新备注');assert.equal(saved.contact,'保留联系人');
}
calls=[];handler=()=>response({id:89});await persist(empty,{...empty,projects:[noteProject]});
assert.equal(JSON.parse(calls[0].body).paymentNote,'付款备注');assert.equal(JSON.parse(calls[0].body).note,'历史续约备注');
calls=[];handler=()=>response({items:[],total:0});
await loadState('projects','page=1&size=20&renewalStart=2026-12-01&renewalEnd=2026-12-31');
assert.ok(calls.some(c=>c.path==='/api/projects/page?page=1&size=20&renewalStart=2026-12-01&renewalEnd=2026-12-31'));
calls=[];await loadState('projects','page=1&size=20');assert.ok(calls.every(c=>!c.path.includes('renewalStart')&&!c.path.includes('renewalEnd')));
console.log('PASS: independent project notes, fresh detail merge, renewal date query and cleared query');

for(const follow of ['2026-12-01','']){
 calls=[];handler=()=>response({follow:follow||null});
 const row={id:71,name:'跟进测试',follow:'2026-11-01',net:500,amount:1000,note:'保留备注'};
 await persist({...empty,bills:[row]},{...empty,bills:[{...row,follow}]});
 assert.equal(calls.length,1);assert.equal(calls[0].path,'/api/bills/71/follow');assert.equal(calls[0].method,'PATCH');assert.deepEqual(JSON.parse(calls[0].body),{follow:follow||null});
}
calls=[];handler=()=>({ok:false,status:403,json:async()=>({message:'无编辑权限'})});
await assert.rejects(persist({...empty,bills:[{id:71,follow:''}]},{...empty,bills:[{id:71,follow:'2026-12-01'}]}),/无编辑权限/);
console.log('PASS: follow-only PATCH, null clearing, no unrelated fields, permission error');
