"use client";
import {useState,useRef} from "react";
export function TermBatch(){
 const [message,setMessage]=useState("");
 const running=useRef(false);
 async function submit(){
 if(running.current)return;
 running.current=true;
 try{
 let offset=0,count=0;
 while(offset<727){
 setMessage(count+" submitted · "+offset+" of 727 checked");
 const res=await fetch("/api/term-batch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({offset})});
 const data=await res.json();
 if(!res.ok)throw Error(data.error);
 offset=data.next;
 count+=data.submitted;
 }
 setMessage("Finished · "+count+" newly submitted · 727 checked. Refresh to verify.");
 }catch(e){setMessage(String(e));}finally{running.current=false;}
 }
 return <div><button type="button" onClick={submit}>Submit 727 CC0 technology proposals for independent review</button><p role="status">{message}</p></div>
}
