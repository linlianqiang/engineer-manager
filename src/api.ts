import {apiFetch,apiMode,getSession} from './auth';
import type {State} from './store';
export async function request<T=any>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{const response=await apiFetch(path,{method,signal,...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});let result;try{result=await response.json()}catch{throw new Error(`请求失败（HTTP ${response.status}）`)}if(!response.ok||result.code!==200)throw new Error(result.message||`请求失败（${response.status}）`);return result.data}
const referenceCache=new Map<string,Promise<any>>();
export function clearReferenceCache(){referenceCache.clear();try{sessionStorage.removeItem('gangan-reference-cache')}catch{}}
async function reference(path:string){
 const scope=JSON.stringify(getSession());const key=scope+path;
 if(referenceCache.has(key))return referenceCache.get(key)!;
 const task=request(path).catch(error=>{referenceCache.delete(key);throw error});
 referenceCache.set(key,task);return task;
}
export async function warmReferenceCache(){await Promise.all([can('base.view')?reference('/api/master-data'):null,can('base.view')?reference('/api/master-data?type=region'):null,can('personnel.view')?reference('/api/personnel'):null])}
export function can(permission:string){return !apiMode||!!getSession()?.permissions?.includes(permission)}
export async function loadListPage(path:string,page=1,size=100){return request<{items:any[];total:number}>(`${path}${path.includes('?')?'&':'?'}page=${page}&size=${size}`)}

const empty=():State=>({projects:[],bills:[],receipts:[],personnel:[],accounts:[],roles:[],masters:{property:[],company:[],region:[],owner:[]}});
let masters:any[]=[];
export const localKey=(kind:string)=>`gangan-api-${getSession()?.name||'anonymous'}-${kind}`;
function local(kind:string){try{return JSON.parse(localStorage.getItem(localKey(kind))||'[]')}catch{return []}}
const pendingLoads=new Map<string,Promise<State>>();
export function loadState(page='all',projectQuery='',billQuery='page=1&size=20&tab=all'):Promise<State>{
 const key=JSON.stringify([getSession(),page,projectQuery,billQuery]);
 const pending=pendingLoads.get(key);if(pending)return pending;
 const task=loadPageState(page,projectQuery,billQuery).finally(()=>pendingLoads.delete(key));
 pendingLoads.set(key,task);return task;
}
async function loadPageState(page:string,projectQuery:string,billQuery:string):Promise<State>{const s=empty();
 const needs=(...pages:string[])=>page==='all'||pages.includes(page);
 await Promise.all([
 needs('projects')&&can('projects.view')?(page==='projects'?((projectQuery==='drafts')?Promise.resolve({items:[],total:0}):request<{items:any[];total:number}>('/api/projects/page?'+(projectQuery||'category='+encodeURIComponent('总公司')+'&page=1&size=20'))):loadListPage('/api/projects/page')).then(v=>{s.projects=[...v.items,...local('drafts')];s.projectTotal=v.total;s.projectSummary='summary' in v?v.summary as State['projectSummary']:undefined}):null,
 needs('ledger')&&can('ledger.view')&&can('ledger.tab.'+new URLSearchParams(billQuery).get('tab'))?request<{items:any[];total:number}>('/api/bills?'+billQuery).then(v=>{s.bills=v.items;s.billTotal=v.total}):null,
 needs('projects','ledger','personnel')&&can('personnel.view')?reference('/api/personnel').then(v=>s.personnel=v):null,
 needs('projects','ledger','base')&&can('base.view')?Promise.all([reference('/api/master-data'),reference('/api/master-data?type=region')]).then(([all,regions])=>{const v=[...all.filter((x:any)=>x.type!=='region'),...regions.map((x:any)=>({...x,type:'region'}))];masters=v;s.masters={property:v.filter((x:any)=>x.type==='property').map((x:any)=>x.name),company:v.filter((x:any)=>x.type==='company').map((x:any)=>x.name),region:v.filter((x:any)=>x.type==='region').map((x:any)=>x.name),owner:v.filter((x:any)=>x.type==='owner').map((x:any)=>x.name)}}):null,
 needs('access')&&can('access.view')?request('/api/roles/permissions').then(v=>s.permissionCatalog=v):null,
 needs('access')&&can('access.view')?request('/api/accounts').then(v=>s.accounts=v):null,
 needs('access')&&can('access.view')?request('/api/roles').then(v=>s.roles=v):null
]);s.masters.owner=[...new Set([...s.personnel.map(p=>p.name)].filter(Boolean))];return s}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export async function persist(before:State,after:State){
 // Pick the primary resource; linked text changes are performed transactionally by the backend.
 for(const key of ['personnel','roles','accounts','projects','bills','receipts'] as const){
  if(same(before[key],after[key]))continue;
  if((key==='projects'||key==='bills')&&!same(before.masters,after.masters))continue;
  const old=new Map(before[key].map(r=>[r.id,r]));const next=new Map(after[key].map(r=>[r.id,r]));
  const ids=[...new Set([...old.keys(),...next.keys()])].filter(id=>!same(old.get(id),next.get(id)));
  if(ids.length!==1)throw new Error('请逐条保存，避免覆盖其他记录');
  const id=ids[0],a:any=old.get(id),b:any=next.get(id);
  if(key==='projects'&&(a?.draft||b?.draft)){
   if(b&&!b.draft)await request('/api/projects','POST',clean(b,key));
   localStorage.setItem(localKey('drafts'),JSON.stringify(after.projects.filter(p=>p.draft)));return;
  }
  if(!b){await request(`/api/${key}/${id}`,'DELETE');if(key==='personnel')clearReferenceCache();return}
  if(key==='bills'&&a&&b){
   const changed=Object.keys(b).filter(field=>!same(b[field],a[field]));
   if(changed.length===1&&changed[0]==='follow'){
    await request('/api/bills/'+id+'/follow','PATCH',{follow:b.follow||null});return;
   }
  }
  const original=a?await request(`/api/${key}/${id}`):{};
  await request(`/api/${key}${a?'/'+id:''}`,a?'PUT':'POST',clean({...original,...(a?Object.fromEntries(Object.entries(b).filter(([k,v])=>!same(v,a[k]))):b)},key));if(key==='personnel')clearReferenceCache();return;
 }
 for(const type of ['property','company','region']){
  const a=before.masters[type]||[],b=after.masters[type]||[];if(same(a,b))continue;
  const removed=a.filter(n=>!b.includes(n)),added=b.filter(n=>!a.includes(n));
  const old=masters.find(x=>x.type===type&&x.name===removed[0]);
  if(removed.length&& !old)throw new Error('基础数据已变化，请刷新后重试');
  await request('/api/master-data'+(old?'/'+old.id:''),old?(added.length?'PUT':'DELETE'):'POST',added.length?{type,name:added[0]}:undefined);clearReferenceCache();return;
 }
}
function clean(row:any,key:string){const result={...row};if(key==='bills')delete result.due;for(const k of ['id','sourceKey','sourceRaw','sourceRow','sourceSheet','warning','draft','contractFiles'])delete result[k];if(key==='projects'){delete result.projectType;delete result.projectName;delete result.propertyUnit;delete result.maintenanceLeader}for(const [k,v] of Object.entries(result))if(v===''&&['start','end','invoice','follow','joined','contractStart','contractEnd','followDate'].includes(k))result[k]=null;return result}
