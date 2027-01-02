import {supabase} from "@/lib/supabase";
import {sameOrigin} from "@/lib/origin";
import batch from "@/lib/review-batch.json";
import {readTerminology,writeTerminology} from "@/lib/terminology";
import {technologyTerms} from "@/lib/technology-terms";
import {proposalSchema} from "@qaamuusai/schemas";
export async function POST(request:Request){
 const fail=(error:string)=>Response.json({error},{status:400});
 if(!sameOrigin(request))return fail("Origin rejected");
 const db=await supabase();
 if(!db)return fail("Configuration missing");
 const {data:{user}}=await db.auth.getUser();
 if(!user)return fail("Sign in required");
 const role=await db.from("user_roles").select("role").eq("user_id",user.id).eq("role","editor").maybeSingle();
 if(!role.data)return fail("Editor required");
 const {offset}=await request.json();
 if(!Number.isInteger(offset)||offset<0||offset>=batch.length)return fail("Invalid batch");
 const group=batch.slice(offset,offset+25);
 const rows=group.map(r=>{
 const seed=technologyTerms.find(t=>t.id===r.seed)!;
 const form=new FormData();
 form.set("definition",r.definition);
 form.set("example",r.example);
 form.set("permission_evidence","QaamuusAI Technology.csv — contributor release under CC0-1.0.");
 form.set("notes","AI-assisted translation, English definition and illustrative Somali example for independent review.");
 return {id:r.id,author_id:user.id,...proposalSchema.parse({category:"translation",term:r.term,translation:r.translation,license:"CC0-1.0",dialect:"Unspecified",source:"QaamuusAI technology glossary (AI-assisted)",notes:writeTerminology(seed,form)})};
 });
 const words=rows.map(r=>r.translation);
 const [existing,published]=await Promise.all([db.from("dataset_entry_revisions").select("id,author_id,status,notes,term,translation").in("translation",words),db.from("dataset_entries").select("notes").in("translation",words)]);
 if(!existing.data||!published.data)return fail("Lookup failed");
 const create=[],pending=[];
 for(const row of rows){
 const matches=(x:{notes:string})=>readTerminology(x.notes)?.seed_id===readTerminology(row.notes)?.seed_id;
 if(published.data.some(matches))continue;
 const old=existing.data.filter(matches);
 if(old.some(x=>["submitted","under_review","published","approved"].includes(x.status)))continue;
 if(!old.length)create.push(row);
 else if(old.length!==1||old[0].id!==row.id||old[0].author_id!==user.id||old[0].status!=="draft"||old[0].term!==row.term||old[0].notes!==row.notes)return fail("Conflicting draft for "+row.translation);
 pending.push(row.id);
 }
 if(create.length){
 const result=await db.from("dataset_entry_revisions").insert(create);
 if(result.error)return fail("Draft creation failed "+result.error.code);
 }
 for(let i=0;i<pending.length;i+=6){
 const results=await Promise.all(pending.slice(i,i+6).map(revision=>db.rpc("submit_revision",{revision})));
 if(results.some(r=>r.error))return fail("Submission failed at "+offset);
 }
 return Response.json({next:offset+rows.length,submitted:pending.length});
}
