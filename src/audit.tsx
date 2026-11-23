import {useState} from 'react';
import {Button,Drawer,Timeline,Pagination,Empty,Tag} from 'antd';
import type {State} from './store';
export type AuditRecord={id:string;actor:string;time:string;module:'projects'|'ledger';action:string;record:string;changes:string};
const names:Record<string,string>={draft:'暂存状态',contractUploaded:'合同上传平台',name:'项目名称',company:'所属公司',property:'物业名称',owner:'负责人',note:'备注',category:'项目分类',contractNo:'合同编号',region:'所属区域',contact:'项目负责人及联系方式',area:'面积',contractAmount:'合同额',settlement:'结算方式',contractStart:'合同开始日期',contractEnd:'合同结束日期',posted:'公示牌上墙',contractFiles:'合同附件',amount:'金额',quarter:'账期',start:'服务开始时间',end:'服务结束时间',status:'开票/回款状态',invoice:'开票时间',due:'付款到期时间',bad:'烂账',net:'扣除挂靠费到账金额',method:'付款方式',account:'账户类型',follow:'跟进时间',date:'回款日期',reference:'回款凭证号',bill:'关联账期',projectId:'关联项目'};
const value=(v:unknown):string=>v==null||v===''?'未填写':typeof v==='boolean'?(v?'是':'否'):Array.isArray(v)?v.map(x=>x.name||String(x)).join('、')||'无':String(v);
export function auditChanges(before:State,after:State,actor:string):AuditRecord[]{const logs:AuditRecord[]=[];for(const key of ['projects','bills','receipts'] as const){const old=new Map(before[key].map(r=>[r.id,r]));const next=new Map(after[key].map(r=>[r.id,r]));for(const id of new Set([...old.keys(),...next.keys()])){const a=old.get(id),b=next.get(id);if(JSON.stringify(a)===JSON.stringify(b))continue;const changes=Object.keys({...a,...b}).filter(k=>k!=='id'&&JSON.stringify((a as any)?.[k])!==JSON.stringify((b as any)?.[k])).map(k=>`${names[k]||k}：${value((a as any)?.[k])} → ${value((b as any)?.[k])}`).join('\n');const r=(b||a)!;const bill=key==='receipts'?after.bills.find(x=>x.id===(r as any).bill)||before.bills.find(x=>x.id===(r as any).bill):null;logs.push({id:crypto.randomUUID(),actor,time:new Date().toISOString(),module:key==='projects'?'projects':'ledger',action:!a?'新增':!b?'删除':'编辑',record:key==='projects'?`${(r as any).name}（项目 #${id}）`:key==='bills'?`${(r as any).name} / ${(r as any).quarter}（账期 #${id}）`:`${bill?.name||'未知项目'}（回款 #${id}，账期 #${(r as any).bill}）`,changes})}}return logs}
export function AuditButton({logs,module}:{logs:AuditRecord[];module:AuditRecord['module']}){
 const [open,setOpen]=useState(false),[page,setPage]=useState(1);
 const records=logs.filter(r=>r.module===module).slice().reverse();
 const pageSize=10;
 return <><Button onClick={()=>{setPage(1);setOpen(true)}}>操作记录</Button><Drawer title="操作记录（当前浏览器记录）" width={760} open={open} onClose={()=>setOpen(false)}>
 {records.length?<><Timeline className="audit-timeline" items={records.slice((page-1)*pageSize,page*pageSize).map(r=>({
 key:r.id,color:r.action==='删除'?'red':r.action==='新增'?'green':'blue',
 children:<article className="audit-entry"><div className="audit-entry-head"><strong>{r.actor}</strong><Tag color={r.action==='删除'?'red':r.action==='新增'?'green':'blue'}>{r.action}</Tag><time dateTime={r.time}>{new Date(r.time).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}</time></div><div className="audit-record">{r.record}</div><div className="audit-changes">{r.changes}</div></article>
 }))}/><Pagination current={page} pageSize={pageSize} total={records.length} onChange={setPage} showSizeChanger={false} showTotal={n=>`共 ${n} 条记录`}/></>:<Empty description="暂无操作记录"/>}
 </Drawer></>
}
