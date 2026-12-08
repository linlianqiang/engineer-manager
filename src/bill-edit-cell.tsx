import {splitOwners} from './owners';
import {useRef,useState} from 'react';
import {Button,DatePicker,Input,InputNumber,Select,Space,Tag} from 'antd';
import {EditOutlined} from '@ant-design/icons';
import dayjs from 'dayjs';
import type {Bill} from './store';
type Field='owner'|'invoice'|'follow'|'note'|'amount';
export function BillEditCell({bill,field,owners,disabled,onSave}:{bill:Bill;field:Field;owners:string[];disabled:boolean;onSave:(id:number,patch:Partial<Bill>)=>Promise<boolean>}){
 const [editing,setEditing]=useState(false),[value,setValue]=useState<string|number|string[]|null>(null),[saving,setSaving]=useState(false);const busy=useRef(false);
 const label={owner:'负责人',invoice:'开票时间',follow:'跟进时间',note:'备注',amount:'付款金额'}[field];
 const valid=field!=='amount'||(typeof value==='number'&&Number.isFinite(value)&&value>=0);
 const save=async()=>{if(busy.current||disabled||!valid)return;const next=field==='owner'?(Array.isArray(value)?value.join(','):''):field==='amount'?value:value??'';if(next===bill[field]){setEditing(false);return}busy.current=true;setSaving(true);try{if(await onSave(bill.id,{[field]:next}))setEditing(false)}finally{busy.current=false;setSaving(false)}};
 if(editing)return <div>
 {field==='owner'?<Select mode="multiple" aria-label={label} style={{width:'100%'}} allowClear showSearch optionFilterProp="label" disabled={disabled||saving} value={Array.isArray(value)?value:[]} options={[...new Set([...owners,...splitOwners(bill.owner||'')])].map(v=>({value:v,label:v}))} onChange={v=>setValue(v??[])}/>:(field==='invoice'||field==='follow')?<DatePicker aria-label={label} style={{width:'100%'}} disabled={disabled||saving} value={value?dayjs(String(value)):null} onChange={v=>setValue(v?.format('YYYY-MM-DD')||'')}/>:field==='amount'?<InputNumber aria-label={label} autoFocus style={{width:'100%'}} min={0} precision={2} disabled={disabled||saving} value={value as number|null} onChange={setValue}/>:<Input.TextArea aria-label={label} autoFocus autoSize={{minRows:2,maxRows:6}} disabled={disabled||saving} value={String(value??'')} onChange={e=>setValue(e.target.value)}/>}
 <Space size={4} style={{marginTop:6}}><Button type="primary" size="small" loading={saving} disabled={disabled||!valid} onClick={()=>void save()}>保存</Button><Button size="small" disabled={saving} onClick={()=>setEditing(false)}>取消</Button></Space></div>;
 if(field==='owner')return <button type="button" className="owner-edit-button" disabled={disabled} aria-label={'修改'+bill.name+'的负责人'} onClick={()=>{setValue(splitOwners(bill.owner||''));setEditing(true)}}><Tag className="project-owner-tag">{bill.owner||'未设置'}</Tag></button>;
 if(field==='invoice'||field==='follow')return <button type="button" className="owner-edit-button project-text-edit" disabled={disabled} aria-label={'修改'+bill.name+'的'+label} onClick={()=>{setValue(bill[field]||'');setEditing(true)}}>{bill[field]||'未设置'}</button>;
 const display=field==='amount'?(bill.amount==null?'—':Number(bill.amount).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})):bill[field]||'—';
 return <div style={{display:'flex',alignItems:'flex-start',gap:4}}><div style={{flex:1,minWidth:0,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{display}</div><Button type="text" size="small" icon={<EditOutlined/>} disabled={disabled} aria-label={'修改'+bill.name+'的'+label} onClick={()=>{setValue(bill[field]??(field==='amount'?null:''));setEditing(true)}}/></div>;
}
