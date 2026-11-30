import dayjs from 'dayjs';
import type {Project,Bill} from './store';
export function settlementMonths(value?:string){
 if(value?.includes('半年'))return 6;
 if(value?.includes('季'))return 3;
 if(value?.includes('年'))return 12;
 if(value?.includes('月'))return 1;
 return undefined;
}
export function periodTitle(months:number,index:number){
 if(months===6)return index%2===0?'上半年':'下半年';
 if(months===3){const n=index+1;const digits=['','一','二','三','四','五','六','七','八','九'];const number=n<10?digits[n]:n<100?(n<20?'十':digits[Math.floor(n/10)]+'十')+digits[n%10]:String(n);return '第'+number+'季度'}
 return '第'+(index+1)+'期';
}
export function generateProjectBills(project:Project,months:number):Bill[]{
 if(![1,3,6,12].includes(months))throw new Error('请选择生成周期');
 const start=dayjs(project.contractStart),end=dayjs(project.contractEnd);
 if(!project.contractStart||!project.contractEnd||!start.isValid()||!end.isValid()||end.isBefore(start))throw new Error('请填写有效的合同期限');
 const cents=Math.round(Number(project.contractAmount)*100);
 if(!Number.isSafeInteger(cents)||cents<0)throw new Error('请填写有效的合同额');
 const rows:Bill[]=[];
 for(let i=0;;i++){
  const from=start.add(i*months,'month');
  if(from.isAfter(end,'day'))break;
  if(i>=1200)throw new Error('生成账期超过 1200 条，请检查合同期限');
  const next=start.add((i+1)*months,'month').subtract(1,'day');
  const to=next.isAfter(end)?end:next;
  rows.push({id:i+1,projectId:project.id,name:project.name,company:project.company,property:project.property,owner:project.owner,note:'',amount:0,quarter:periodTitle(months,i),start:from.format('YYYY-MM-DD'),end:to.format('YYYY-MM-DD'),status:'未开票',invoice:'',bad:false,net:null,method:project.settlement||'',account:'对公',follow:''});
 }
 const amount=Math.floor(cents/rows.length);
 return rows.map((row,i)=>({...row,amount:(i===rows.length-1?cents-amount*(rows.length-1):amount)/100}));
}
