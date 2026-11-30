import {useState,useRef,useEffect} from 'react';
import {Alert,Modal,Select,Table,InputNumber,Input,App,DatePicker,Button} from 'antd';
import {PlusOutlined,CloseOutlined} from '@ant-design/icons';
import dayjs from 'dayjs';
import {apiMode} from './auth';
import {can,request} from './api';
import type {Project,Bill} from './store';
import {generateProjectBills,settlementMonths,periodTitle} from './project-bills';
export function ProjectBillsPreview({project,onCancel,onLocalSave,onSaved}:{project:Project;onCancel:()=>void;onLocalSave:(bills:Bill[])=>Promise<boolean>;onSaved:()=>Promise<void>}){
 const initial=settlementMonths(project.settlement);
 type PreviewRow=Bill;
 const [months,setMonths]=useState<number|undefined>(initial),[rows,setRows]=useState<PreviewRow[]>([]);
 const [saving,setSaving]=useState(false),[failure,setFailure]=useState(''),[started,setStarted]=useState(false),[previewLoading,setPreviewLoading]=useState(false),[previewRetry,setPreviewRetry]=useState(0);
 const busy=useRef(false),submission=useRef<{requestId:string;project:unknown;paymentCycleMonths:number;receivables:unknown[]}|undefined>(undefined);
 const {message}=App.useApp();
 const projectPayload=()=>{const {id,draft,...payload}=project;return payload};
 useEffect(()=>{
  if(!months)return;let active=true;setRows([]);setFailure('');setPreviewLoading(true);
  const load=async()=>{
   if(!apiMode)return generateProjectBills(project,months);
   const result=await request<Partial<PreviewRow>[]|{receivables:Partial<PreviewRow>[]}>('/api/projects/receivables-preview','POST',{project:projectPayload(),paymentCycleMonths:months});
   const items=Array.isArray(result)?result:result.receivables;
   if(!Array.isArray(items)||!items.length||items.some(r=>!r.start||!r.end||!Number.isFinite(r.amount)))throw new Error('预览接口返回的账期无效');
   return items.map((r,i)=>({...r,id:i+1,quarter:periodTitle(months,i),status:'未开票'} as PreviewRow));
  };
  void load().then(items=>{if(active)setRows(items)}).catch(e=>{if(active)setFailure(e instanceof Error?e.message:'预览失败')}).finally(()=>{if(active)setPreviewLoading(false)});
  return()=>{active=false};
 },[months,project,previewRetry]);
 const sum=rows.reduce((n,r)=>n+Math.round(r.amount*100),0);
 const amountValid=rows.length>0&&rows.every(r=>Number.isFinite(r.amount)&&r.amount>=0)&&sum===Math.round((project.contractAmount||0)*100);
 const ordered=[...rows].sort((a,b)=>a.start.localeCompare(b.start));
 const datesValid=rows.length>0&&ordered.every((row,i)=>!!row.start&&!!row.end&&dayjs(row.start).isValid()&&dayjs(row.end).isValid()&&row.start<=row.end&&row.start>=project.contractStart!&&row.end<=project.contractEnd!&&(i===0?row.start===project.contractStart:row.start===dayjs(ordered[i-1].end).add(1,'day').format('YYYY-MM-DD')))&&ordered.at(-1)?.end===project.contractEnd;
 const valid=amountValid&&datesValid&&!!months&&rows.every(row=>!!row.quarter.trim());
 const locked=started||saving||previewLoading;
 const updateDate=(id:number,key:'start'|'end',value:string)=>setRows(items=>items.map(row=>row.id===id?{...row,[key]:value}:row));
 const addRow=()=>setRows(items=>[...items,{id:Math.max(0,...items.map(r=>r.id))+1,projectId:project.id,name:project.name,company:project.company,property:project.property,owner:project.owner,quarter:periodTitle(months!,items.length),start:'',end:'',amount:0,status:'未开票',invoice:'',bad:false,net:null,method:project.settlement||'',account:'对公',follow:'',note:''}]);
 const removeRow=(id:number)=>setRows(items=>items.filter(r=>r.id!==id));
 const confirm=async()=>{
  if(busy.current||!valid||!can('projects.edit')||!can('ledger.edit'))return;busy.current=true;setSaving(true);setFailure('');
  try{
   if(!apiMode){if(await onLocalSave(rows))onCancel();return}
   setStarted(true);
   if(!submission.current){
    const payload={project:projectPayload(),paymentCycleMonths:months!,receivables:rows.map(({quarter,start,end,amount})=>({quarter,start,end,amount}))};
    const key='gangan-project-create-'+JSON.stringify(payload);
    let requestId:string=crypto.randomUUID();
    try{requestId=sessionStorage.getItem(key)||requestId;sessionStorage.setItem(key,requestId)}catch{}
    submission.current={requestId,...payload};
   }
   await request('/api/projects/with-receivables','POST',submission.current);
   message.success('项目和 '+rows.length+' 条回款账期已保存');await onSaved();onCancel();
  }catch(e){
   setFailure((e instanceof Error?e.message:'保存失败')+'。可再次确认重试，将沿用同一个请求编号。');
  }finally{busy.current=false;setSaving(false)}
 };
 return <Modal title="确认生成应收账期" open width={850} maskClosable={false} closable={!saving} onCancel={()=>{if(!saving){onCancel()}}} onOk={()=>void confirm()} confirmLoading={saving} okText="确认并保存" cancelText={started?'关闭':'返回修改'} okButtonProps={{disabled:!valid||previewLoading}} cancelButtonProps={{disabled:saving}}>
 <p>{project.name} · 合同期限：{project.contractStart} 至 {project.contractEnd}</p>
 <p>按期数平均分摊合同总额，最后一期补齐尾差。生成的是应收账期，初始状态为“未开票”。</p>
 <Select aria-label="生成周期" disabled={started||saving} value={months} placeholder="请选择生成周期" style={{width:220}} options={[{label:'每月',value:1},{label:'每季度（3个月）',value:3},{label:'每半年（6个月）',value:6},{label:'每年（12个月）',value:12}]} onChange={setMonths}/><Button style={{marginLeft:8}} icon={<PlusOutlined/>} disabled={locked||!months} onClick={addRow}>新增</Button>
 {!started&&failure&&<Button onClick={()=>setPreviewRetry(v=>v+1)} disabled={previewLoading}>重新预览</Button>}{failure&&<Alert style={{marginTop:12}} type="error" message={failure}/>}
 <Table loading={previewLoading} rowKey="id" size="small" style={{marginTop:12}} dataSource={rows} pagination={false} scroll={{y:360}} columns={[{title:'账期',width:145,render:(_,r)=><Input aria-label={'账期标题'+r.id} disabled={locked} value={r.quarter} onChange={e=>setRows(items=>items.map(row=>row.id===r.id?{...row,quarter:e.target.value}:row))}/>},{title:'开始日期',render:(_,r)=><DatePicker aria-label={r.quarter+'开始日期'} disabled={locked} value={r.start?dayjs(r.start):null} onChange={v=>updateDate(r.id,'start',v?.format('YYYY-MM-DD')||'')}/>},{title:'截止日期',render:(_,r)=><DatePicker aria-label={r.quarter+'截止日期'} disabled={locked} value={r.end?dayjs(r.end):null} onChange={v=>updateDate(r.id,'end',v?.format('YYYY-MM-DD')||'')}/>},{title:'应收金额（元）',render:(_,r)=><InputNumber aria-label={r.quarter+'应收金额'} min={0} precision={2} disabled={started||saving} value={r.amount} onChange={v=>setRows(items=>items.map(item=>item.id===r.id?{...item,amount:v??NaN}:item))}/>},{title:'状态',dataIndex:'status'},{title:'操作',width:50,render:(_,r)=><Button type="text" danger icon={<CloseOutlined/>} aria-label={'删除'+r.quarter} disabled={locked} onClick={()=>removeRow(r.id)}/>}]}/>
 <p>共 {rows.length} 期，合计 ¥{(sum/100).toFixed(2)} / 合同总额 ¥{(project.contractAmount||0).toFixed(2)}</p>
 {!amountValid&&rows.length>0&&<Alert type="warning" message="各期应收金额合计须等于合同总额。"/>}
 {rows.some(row=>!row.quarter.trim())&&<Alert type="warning" message="请填写每一期的账期标题。"/>}
 {!datesValid&&rows.length>0&&<Alert style={{marginTop:8}} type="warning" message="请填写各期开始和截止日期，账期需连续、不重叠并完整覆盖合同期限。"/>}
 </Modal>;
}
