export const auditFieldNames:Record<string,string>={draft:'暂存状态',contractUploaded:'合同上传平台',name:'项目名称',company:'所属公司',property:'物业名称',owner:'负责人',note:'备注',paymentNote:'付款信息备注',projectName:'项目名称',propertyUnit:'物业名称',maintenanceLeader:'负责人',projectType:'项目分类',remainingDays:'合同剩余天数',warning:'合同状态',renewalOwner:'续约负责人',followDate:'跟进日期',followStatus:'跟进情况',contractStatus:'合同状态',category:'项目分类',contractNo:'合同编号',region:'所属区域',contact:'项目负责人及联系方式',area:'面积',contractAmount:'合同额',settlement:'付款方式',contractStart:'合同开始日期',contractEnd:'合同结束日期',posted:'公示牌上墙',contractFiles:'合同附件',amount:'金额',quarter:'账期',start:'服务开始时间',end:'服务结束时间',status:'开票/回款状态',invoice:'开票时间',due:'付款到期时间',bad:'烂账',net:'扣除挂靠费到账金额',method:'付款方式',account:'账户类型',follow:'跟进时间',date:'回款日期',reference:'回款凭证号',bill:'关联账期',projectId:'关联项目'};

export function auditRecordTitle(record:string){
 return record.replace(/[（(]\s*\/api\/[^）)]*[）)]/g,'').replace(/\s*\/api\/\S+/g,'').replace(/[（(](?:项目|账期|回款)\s*#.*?[）)]/g,'').trim();
}
const hidden=new Set(['id','projectId','bill','sourceKey','sourceRaw','sourceRow','sourceSheet','关联项目','关联账期']);
const numeric=new Set(['amount','net','contractAmount','area','金额','应收金额','付款金额','合同额','面积','扣除挂靠费到账金额']);
function displayValue(text:string,key:string){
 const v=text.trim();if(['null','undefined',''].includes(v))return '未填写';
 if(v==='true')return '是';if(v==='false')return '否';
 if(numeric.has(key)&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v)&&Number.isFinite(Number(v)))return Number(v).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const categories:Record<string,string>={QUANZHOU:'总公司',XIAMEN:'厦门分公司',PARTNER:'合作挂靠项目',TERMINATED:'合同终止'};
 return key==='projectType'?categories[v]||v:v;
}
export function auditChangeText(changes:string,module:string){
 return changes.split('\n').flatMap(line=>{
  const match=line.match(/^\s*([^：:]+)[：:]\s*(.*)$/);if(!match)return line;
  const [,raw,content]=match,key=raw.trim();if(hidden.has(key))return [];
  const label=key==='note'&&module==='projects'?'续约情况备注':auditFieldNames[key]||(/^[a-zA-Z_][\w.]*$/.test(key)?'其他信息':key);
  const parts=content.split(/\s*→\s*/).map(v=>displayValue(v,key));
  if(parts.length===2&&parts[0]===parts[1])return [];
  return label+'：'+parts.join(' → ');
 }).join('\n')||'无其他内容变更';
}
