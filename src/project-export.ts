import ExcelJS from 'exceljs';
import type {Project} from './store';
export const projectExportFields=[['项目名称','name'],['项目编号','contractNo'],['负责人','owner'],['物业名称','property'],['所属区域','region'],['项目负责人及联系方式','contact'],['面积（㎡）','area'],['合同额（元）','contractAmount'],['付款方式','settlement'],['合同开始日期','contractStart'],['合同截止日期','contractEnd'],['付款信息备注','paymentNote'],['续约情况备注','note']] as const;
export async function projectWorkbook(rows:Project[],selected:string[]){
 const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet('项目管理',{views:[{state:'frozen',ySplit:1}]});
 const fields=projectExportFields.filter(([,key])=>selected.includes(key));
 sheet.columns=[{header:'序号',width:8},...fields.map(([header])=>({header,width:24}))];
 rows.forEach((row,i)=>sheet.addRow([i+1,...fields.map(([,key])=>row[key]??'')]));
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
 sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF315FE9'}};
 sheet.getRow(1).height=24;
 fields.forEach(([,key],i)=>{if(key==='area'||key==='contractAmount')sheet.getColumn(i+2).numFmt='#,##0.00'});
 sheet.autoFilter={from:{row:1,column:1},to:{row:rows.length+1,column:fields.length+1}};
 return workbook.xlsx.writeBuffer();
}
