import ExcelJS from 'exceljs';
import type {Bill} from './store';
export async function ledgerWorkbook(rows:Bill[],selectedFields?:string[]){
 const workbook=new ExcelJS.Workbook();
 const sheet=workbook.addWorksheet('回款台账',{views:[{state:'frozen',ySplit:1}]});
 const allFields:[string,keyof Bill][]=[['项目','name'],['所属公司','company'],['物业','property'],['负责人','owner'],['应收金额','amount'],['账期','quarter'],['开始时间','start'],['结束时间','end'],['回款状态','status'],['开票时间','invoice'],['烂账','bad'],['到账金额','net'],['付款方式','method'],['账户类型','account'],['跟进时间','follow'],['备注','note']];
 const fields=selectedFields?selectedFields.map(key=>allFields.find(field=>field[1]===key)).filter((field):field is [string,keyof Bill]=>!!field):allFields;
 sheet.columns=[{header:'序号',width:8},...fields.map(([header,key])=>({header,width:key==='name'||key==='property'||key==='note'?32:18}))];
 rows.forEach((row,i)=>sheet.addRow([i+1,...fields.map(([,key])=>key==='bad'?(row.bad?'是':'否'):row[key]??'')]));
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
 sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF315FE9'}};
 sheet.getRow(1).height=24;
 fields.forEach(([,key],i)=>{if(key==='amount'||key==='net')sheet.getColumn(i+2).numFmt='#,##0.00'});
 sheet.autoFilter={from:{row:1,column:1},to:{row:rows.length+1,column:fields.length+1}};
 return workbook.xlsx.writeBuffer();
}
