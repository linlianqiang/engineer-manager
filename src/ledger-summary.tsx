import {useEffect,useState} from 'react';
import {Button} from 'antd';
import dayjs from 'dayjs';
import {can,request} from './api';
import {apiMode} from './auth';
import type {Bill,Project} from './store';
type Totals={contractAmount?:number;unpaid?:number;due?:number;bad?:number};
export function LedgerSummary({projects,bills,revision}:{projects:Project[];bills:Bill[];revision:number}){
 const canProjects=can('projects.view'),canAllBills=can('ledger.view')&&can('ledger.tab.all');
 const [totals,setTotals]=useState<Totals>({}),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!apiMode)return;let active=true;setFailed(false);
  void Promise.allSettled([
   canProjects?request<{summary:{contractAmount:number}}>('/api/projects/page?page=1&size=1'):Promise.resolve(undefined),
   canAllBills?request<{summary:{unpaid:number;due:number;bad:number}}>('/api/bills?tab=all&page=1&size=1'):Promise.resolve(undefined)
  ]).then(([projectsResult,billsResult])=>{
   if(!active)return;
   const projectSummary=projectsResult.status==='fulfilled'?projectsResult.value?.summary:undefined;
   const billSummary=billsResult.status==='fulfilled'?billsResult.value?.summary:undefined;
   setTotals({contractAmount:projectSummary?.contractAmount,unpaid:billSummary?.unpaid,due:billSummary?.due,bad:billSummary?.bad});
   setFailed((canProjects&&!projectSummary)||(canAllBills&&!billSummary));
  });
  return()=>{active=false};
 },[revision,retry,canProjects,canAllBills]);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
 const sum=(rows:Bill[])=>rows.reduce((n,b)=>n+Math.round((b.amount||0)*100),0)/100;
 const values:Totals=apiMode?totals:{
  contractAmount:projects.filter(p=>!p.draft).reduce((n,p)=>n+Math.round((p.contractAmount||0)*100),0)/100,
  unpaid:sum(bills.filter(b=>b.status==='已开票未回款')),
  due:sum(bills.filter(b=>b.status==='未开票'&&((b.end&&dayjs(b.end).isValid()&&b.end<today)||(b.method?.includes('先付')&&b.start&&b.end&&b.start<=today&&b.end>=today)))),
  bad:sum(bills.filter(b=>b.bad))
 };
 return <div className="summary">{([['总合同额','contractAmount'],['已开票未回款','unpaid'],['已到期未开票','due'],['烂账','bad']] as const).map(([label,key])=><div key={key}><span>{label}</span><b>{values[key]==null?'—':'¥ '+Number(values[key]).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>)}{apiMode&&(!canProjects||!canAllBills)&&<span>部分全局汇总暂无查看权限</span>}{failed&&<Button type="link" onClick={()=>setRetry(v=>v+1)}>汇总加载失败，重试</Button>}</div>;
}
