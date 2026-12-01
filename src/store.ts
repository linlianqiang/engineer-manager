import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import type {AuditRecord} from './audit';
import {apiMode} from './auth';
import { source } from './seed';
export type Project={id:number;name:string;company:string;property:string;owner:string;note:string;paymentNote?:string;draft?:boolean;contractUploaded?:boolean;category?:string;contractNo?:string;region?:string;contact?:string;area?:number;contractAmount?:number;settlement?:string;contractStart?:string;contractEnd?:string;posted?:boolean;contractFiles?:{name:string;url:string}[]};
export type Bill=Project & {projectId:number|null;amount:number;quarter:string;start:string;end:string;status:string;invoice:string;bad:boolean;net:number|null;method:string;account:string;follow:string};
export type Receipt={id:number;bill:number;amount:number;date:string;method:string;reference:string;note:string};
export type Role={id:number;name:string;note:string;permissions:string[]};
export type Account={id:number;login:string;name:string;role:number;enabled:boolean};
export type Personnel={id:number;name:string;role:string;phone:string;joined:string;education:string};
export type State={projectSummary?:{projectCount:number;contractAmount:number;expiringThisMonth:number};projectTotal?:number;billTotal?:number;permissionCatalog?:string[];auditLogs?:AuditRecord[];personnel:Personnel[];projects:Project[];bills:Bill[];receipts:Receipt[];masters:Record<string,string[]>;roles:Role[];accounts:Account[]};
export const permissionGroups:Record<string,string[]>={'ledger':['view','edit','receipt','export'],'projects':['view','edit'],'personnel':['view','edit'],'base':['view','edit'],'access':['view','edit']};
export const allPermissions=Object.entries(permissionGroups).flatMap(([k,vs])=>vs.map(v=>`${k}.${v}`));
function read<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
const seedBills=source.map((d,i)=>({id:i,projectId:i,name:String(d[0]),owner:String(d[1]),amount:Number(d[2]),quarter:String(d[3]),property:String(d[4]),note:String(d[5]),company:'港安',start:d[7]?'2026-10-01':'2026-07-01',end:d[7]?'2026-12-31':'2026-09-30',status:'未开票',invoice:'',bad:false,net:null,method:'季度后付',account:'对公',follow:'2026-11-14'}));
const legacy=read<Bill[]>('gangan-ledger-v2',seedBills);
const projects=read<Project[]>('gangan-projects-v1',legacy.map(d=>({id:d.id,name:d.name,company:d.company,property:d.property,owner:d.owner,note:d.note})));
legacy.forEach(d=>{if(!projects.some(p=>p.name===d.name&&p.company===d.company))projects.push({...d,id:Math.max(-1,...projects.map(p=>p.id))+1})});
const access=read('gangan-access-v1',{roles:[{id:1,name:'管理员',note:'全部权限',permissions:allPermissions},{id:2,name:'财务',note:'维护账期与回款',permissions:['ledger.view','ledger.edit','ledger.receipt','ledger.export','projects.view','base.view']},{id:3,name:'只读用户',note:'只读查看',permissions:['ledger.view','projects.view']}],accounts:[{id:1,login:'admin',name:'管理员',role:1,enabled:true},{id:2,login:'finance',name:'财务账号（示例）',role:2,enabled:true}]});
const initial:State=read<State>('gangan-react-v1',{personnel:[],projects,bills:legacy.map(d=>({...d,projectId:projects.find(p=>p.name===d.name&&p.company===d.company)!.id})),receipts:read('gangan-receipts-v1',[]),masters:read('gangan-masters-v1',{property:[...new Set(projects.map(p=>p.property))],company:[...new Set(projects.map(p=>p.company))],owner:[...new Set(projects.map(p=>p.owner))]}),...access});
if(!initial.personnel || (!read<State|null>('gangan-react-v1',null)&&!initial.personnel.length)){initial.personnel=[...new Set([...initial.masters.owner,...initial.projects.map(p=>p.owner)].filter(Boolean))].map((name,i)=>({id:i+1,name,role:'负责人',phone:'',joined:'',education:''}));}
initial.masters.region??=[];
const slice=createSlice({name:'finance',initialState:apiMode?{projects:[],bills:[],receipts:[],personnel:[],accounts:[],roles:[],masters:{property:[],company:[],region:[],owner:[]}} as State:initial,reducers:{replace:(_s,a:PayloadAction<State>)=>a.payload}});
export const {replace}=slice.actions;
export const store=configureStore({reducer:slice.reducer});
export type Dispatch=typeof store.dispatch;
export const nextId=(rows:{id:number}[])=>Math.max(0,...rows.map(x=>x.id))+1;
