import {Select} from 'antd';

export const settlementMethods=['半年先付','季度付款','半年后付','一年先付','月付','年度付款','其他'];

// Keep legacy values selectable without translating or rewriting stored data.
export function SettlementSelect({value,onChange}:{value?:string;onChange?:(value:string)=>void}){
 const values=value&&!settlementMethods.includes(value)?[value,...settlementMethods]:settlementMethods;
 return <Select allowClear value={value} onChange={onChange} placeholder="请选择付款方式" options={values.map(v=>({value:v,label:v}))}/>;
}
