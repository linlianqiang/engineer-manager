import {useEffect,useState} from 'react';
import {getSession} from './auth';

// Keep query controls across menu changes and reloads; fetched rows stay in memory.
export function useViewState<T>(name:string,initial:T){
 const key='gangan-view-'+(getSession()?.name||'anonymous')+'-'+name;
 const [value,setValue]=useState<T>(()=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')??initial}catch{return initial}});
 useEffect(()=>{try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}},[key,value]);
 return [value,setValue] as const;
}
