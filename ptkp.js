import {REGULATIONS} from "../data/regulations.js";
export function resolvePtkpCode(maritalStatus,dependents){
 const m=String(maritalStatus||"").toUpperCase(),d=Number(dependents);
 if(!["TK","K"].includes(m)||!Number.isInteger(d)||d<0||d>3)return {ok:false,reason:"INVALID_PTKP",message:"Status PTKP atau jumlah tanggungan tidak valid."};
 const code=`${m}/${d}`,annualAmount=REGULATIONS.ptkp.annual[code];
 return typeof annualAmount==="number"?{ok:true,code,annualAmount,verified:REGULATIONS.ptkp.verified}:{ok:false,reason:"PTKP_UNAVAILABLE"};
}
export function resolveTerCategory(code){
 if(!Object.hasOwn(REGULATIONS.ptkp.annual,code))return {ok:false,reason:"INVALID_PTKP"};
 if(["TK/0","TK/1","K/0"].includes(code))return {ok:true,category:"A"};
 if(["TK/2","TK/3","K/1","K/2"].includes(code))return {ok:true,category:"B"};
 if(code==="K/3")return {ok:true,category:"C"};
 return {ok:false,reason:"INVALID_PTKP"};
}
export function infoStatus(status){const [m,d]=String(status||"").split("/");const p=resolvePtkpCode(m,Number(d));if(!p.ok)throw new Error(p.message||p.reason);return {...p,kategori:resolveTerCategory(p.code).category};}
