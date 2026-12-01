import {clearReferenceCache,warmReferenceCache} from './api';
import {useEffect,useState,useRef,type ReactNode} from 'react';
import {Alert,Button,Form,Input,message,Result,Modal} from 'antd';
import {Navigate,useLocation,useNavigate} from 'react-router-dom';
const apiBaseUrl=String((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const key='gangan-session-v1';
const event='gangan-auth-change';
export type Session={accessToken:string;expiresAt:number;name:string;permissions?:string[]};
// Set VITE_AUTH_MODE=api to connect to POST /api/auth/login.
export const apiMode=(import.meta as any).env?.VITE_AUTH_MODE!=='demo';
export function getSession():Session|null{try{const s=JSON.parse(sessionStorage.getItem(key)||'null');return s&&typeof s.accessToken==='string'&&s.accessToken&&Number.isFinite(s.expiresAt)&&s.expiresAt>Date.now()?s:null}catch{return null}}
export async function remoteLogout(){try{await apiFetch('/api/auth/logout',{method:'POST'})}finally{logout()}}
export function logout(){clearReferenceCache();sessionStorage.removeItem(key);window.dispatchEvent(new Event(event))}
function saveSession(s:Session){if(!s.accessToken||!Number.isFinite(s.expiresAt)||s.expiresAt<=Date.now())throw new Error('登录响应缺少有效 token 或过期时间');sessionStorage.setItem(key,JSON.stringify(s));window.dispatchEvent(new Event(event))}
export async function apiFetch(path:string,options:RequestInit={}){if(!path.startsWith('/api/')||path.includes('\\'))throw new Error('仅支持 /api/ 请求');const s=getSession();if(!s){logout();throw new Error('登录已过期，请重新登录')}const headers=new Headers(options.headers);headers.set('Authorization',`Bearer ${s.accessToken}`);const response=await fetch(apiBaseUrl+path,{...options,headers});if(response.status===401){if(getSession()?.accessToken===s.accessToken)logout();throw new Error('登录已过期，请重新登录')}return response}
function useSession(){const [session,setSession]=useState(getSession);useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const check=()=>{clearTimeout(timer);const s=getSession();setSession(s);if(s)timer=setTimeout(check,Math.min(s.expiresAt-Date.now()+10,2147483647))};check();window.addEventListener(event,check);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);return()=>{clearTimeout(timer);window.removeEventListener(event,check);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)}},[]);return session}
export function LogoutButton({type}:{type?:'link'}){
 const [open,setOpen]=useState(false),[submitting,setSubmitting]=useState(false);const busy=useRef(false);
 const confirm=async()=>{if(busy.current)return;busy.current=true;setSubmitting(true);try{await remoteLogout()}catch{message.error('退出请求失败，本地会话已清除')}finally{busy.current=false;setSubmitting(false);setOpen(false)}};
 return <><Button type={type} onClick={()=>setOpen(true)}>退出登录</Button><Modal title="确认退出登录？" open={open} onOk={()=>void confirm()} onCancel={()=>{if(!submitting)setOpen(false)}} okText="退出登录" cancelText="取消" confirmLoading={submitting} okButtonProps={{danger:true,disabled:submitting}} cancelButtonProps={{disabled:submitting}} closable={!submitting} maskClosable={!submitting} keyboard={!submitting}><p>退出后需要重新登录，未保存的修改不会保留。</p></Modal></>;
}
export function RequireAuth({children,permission}:{children:ReactNode;permission?:string}){
 const session=useSession();const location=useLocation();
 if(!apiMode)return children;
 if(!session)return <Navigate to="/login" replace state={{from:location.pathname,reason:'请登录后继续；登录过期时需重新登录。'}}/>;
 if(permission&&!session.permissions?.includes(permission)){
  const fallback=['projects','ledger','base','personnel','access'].find(page=>session.permissions?.includes(page+'.view'));
  return fallback?<Navigate to={'/'+fallback} replace/>:<Result status="403" title="暂无页面访问权限" subTitle="请联系管理员分配权限。" extra={<LogoutButton/>}/>;
 }
 return children;
}
export function Login(){const session=useSession(),location=useLocation(),navigate=useNavigate();const [loading,setLoading]=useState(false);const target=['/projects','/ledger','/base','/personnel','/access'].includes(location.state?.from)?location.state.from:'/projects';
 const submit=async(v:{username:string;password:string})=>{setLoading(true);try{if(apiMode){const response=await fetch(apiBaseUrl+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)});if(!response.ok)throw new Error(response.status===401?'账号或密码错误':'登录失败，请稍后重试');const result=await response.json();if(result.code!==200)throw new Error(result.message||'登录失败');const data=result.data;const payload=JSON.parse(atob(data.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));clearReferenceCache();saveSession({accessToken:data.token,expiresAt:Number(payload.exp)*1000,name:data.username,permissions:data.permissions});try{const info=await apiFetch('/api/user/info');const user=await info.json();if(!info.ok||user.code!==200)throw new Error(user.message||'无法读取用户信息');saveSession({...getSession()!,name:user.data.name,permissions:user.data.permissions})}catch(error){logout();throw error}}else{if(v.username!=='admin'||v.password!=='admin123')throw new Error('演示账号或密码错误');saveSession({accessToken:'demo-'+crypto.randomUUID(),expiresAt:Date.now()+30*60*1000,name:'管理员'})}if(apiMode)await warmReferenceCache();navigate(target,{replace:true})}catch(e){message.error(e instanceof Error?e.message:'登录失败，请重试')}finally{setLoading(false)}};
 if(session)return <Navigate to={target} replace/>;
 return <main className="login-page"><section className="login-intro"><div className="login-logo">港</div><h1>港安消防</h1><p>项目与财务管理平台</p><div className="login-description">项目管理 · 合同跟进 · 回款管理</div></section><section className="login-card"><h2>欢迎登录</h2><p>登录账号，进入工作台</p>{location.state?.reason&&<Alert type="info" showIcon message={location.state.reason}/>}<Form layout="vertical" size="large" onFinish={submit}><Form.Item name="username" label="账号" rules={[{required:true,whitespace:true,message:'请输入账号'}]}><Input autoComplete="username" placeholder="请输入账号"/></Form.Item><Form.Item name="password" label="密码" rules={[{required:true,message:'请输入密码'}]}><Input.Password autoComplete="current-password" placeholder="请输入密码"/></Form.Item><Button block type="primary" htmlType="submit" loading={loading}>登录</Button></Form>{!apiMode&&<Alert type="info" message="演示登录：admin / admin123" description="当前未接入认证服务，演示会话 30 分钟后过期。"/>}<small>港安消防 · 管理系统</small></section></main>
}
