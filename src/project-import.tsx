import {App,Button} from 'antd';
import {apiFetch} from './auth';
export type ImportProject={projectId?:number;importRowId?:string;rowNumber?:number;contractNo:string;projectName:string;[key:string]:unknown};
export class ImportError extends Error{constructor(message:string,public errors:{rowNumber:number;field:string;reason:string;sheetName?:string}[]=[],public expired=false){super(message)}}
export async function call<T>(url:string,method='GET',body?:FormData|{importRowIds:string[]}):Promise<T>{
 const response=await apiFetch(url,{method,...(body instanceof FormData?{body}:body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const result=await response.json();
 if(!response.ok||(result.code!==undefined&&result.code!==200))throw new ImportError(result.message||'请求失败',result.errors||result.data?.errors||[],response.status===410||result.code==='COMPARISON_EXPIRED');
 return result.data??result;
}
export function ProjectImport(_props:{onAdd:(row:ImportProject)=>Promise<boolean>;onChanged:()=>void}){
 const {message}=App.useApp();
 return <Button onClick={()=>message.info('待开发')}>导入数据比对</Button>;
}
