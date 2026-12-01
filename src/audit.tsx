import {auditFieldNames as names,auditRecordTitle,auditChangeText} from './audit-display';
import {useState,useEffect} from 'react';
import {apiMode} from './auth';
import {request} from './api';
import {Button,Drawer,Timeline,Pagination,Empty,Tag,Alert,Spin} from 'antd';
import type {State} from './store';
export type AuditRecord={id:string;actor:string;time:string;module:'projects'|'ledger';action:string;record:string;changes:string};
const value=(v:unknown):string=>v==null||v===''?'未填写':typeof v==='boolean'?(v?'是':'否'):Array.isArray(v)?v.map(x=>x.name||String(x)).join('、')||'无':String(v);
export function auditChanges(before:State,after:State,actor:string):AuditRecord[]{const logs:AuditRecord[]=[];for(const key of ['projects','bills','receipts'] as const){const old=new Map(before[key].map(r=>[r.id,r]));const next=new Map(after[key].map(r=>[r.id,r]));for(const id of new Set([...old.keys(),...next.keys()])){const a=old.get(id),b=next.get(id);if(JSON.stringify(a)===JSON.stringify(b))continue;const changes=Object.keys({...a,...b}).filter(k=>k!=='id'&&JSON.stringify((a as any)?.[k])!==JSON.stringify((b as any)?.[k])).map(k=>`${names[k]||k}：${value((a as any)?.[k])} → ${value((b as any)?.[k])}`).join('\n');const r=(b||a)!;const bill=key==='receipts'?after.bills.find(x=>x.id===(r as any).bill)||before.bills.find(x=>x.id===(r as any).bill):null;logs.push({id:crypto.randomUUID(),actor,time:new Date().toISOString(),module:key==='projects'?'projects':'ledger',action:!a?'新增':!b?'删除':'编辑',record:key==='projects'?`${(r as any).name}（项目 #${id}）`:key==='bills'?`${(r as any).name} / ${(r as any).quarter}（账期 #${id}）`:`${bill?.name||'未知项目'}（回款 #${id}，账期 #${(r as any).bill}）`,changes})}}return logs}
export function AuditButton({logs,module}:{logs:AuditRecord[];module:AuditRecord['module']}){
 const [open,setOpen]=useState(false),[page,setPage]=useState(1);
 const [shared,setShared]=useState<AuditRecord[]>([]),[total,setTotal]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!open||!apiMode)return;let active=true;setLoading(true);setError('');request<{items:AuditRecord[];total:number}>(`/api/audit-logs?page=${page}&size=10`).then(data=>{if(active){setShared(data.items);setTotal(data.total)}}).catch(e=>{if(active)setError(e.message||'操作记录加载失败')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[open,page]);
 const records=apiMode?shared:logs.filter(r=>r.module===module).slice().reverse();
 const pageSize=10;
 return <><Button onClick={()=>{setPage(1);setOpen(true)}}>操作记录</Button><Drawer title={apiMode?"操作记录（所有人）":"操作记录（本地演示）"} width={760} open={open} onClose={()=>setOpen(false)}>
 {error?<Alert type="error" message={error}/>:loading?<Spin/>:records.length?<><Timeline className="audit-timeline" items={(apiMode?records:records.slice((page-1)*pageSize,page*pageSize)).map(r=>({
 key:r.id,color:r.action==='删除'?'red':r.action==='新增'?'green':'blue',
 children:<article className="audit-entry"><div className="audit-entry-head"><strong>{r.actor}</strong><Tag color={r.action==='删除'?'red':r.action==='新增'?'green':'blue'}>{r.action}</Tag><time dateTime={r.time}>{new Date(r.time).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}</time></div><div className="audit-record">{auditRecordTitle(r.record)}</div><div className="audit-changes">{auditChangeText(r.changes,r.module)}</div></article>
 }))}/><Pagination current={page} pageSize={pageSize} total={apiMode?total:records.length} onChange={setPage} showSizeChanger={false} showTotal={n=>`共 ${n} 条记录`}/></>:<Empty description="暂无操作记录"/>}
 </Drawer></>
}
