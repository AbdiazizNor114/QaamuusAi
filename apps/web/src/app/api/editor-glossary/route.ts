import { sameOrigin } from "@/lib/origin";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, {status:403});
  const db = await supabase();
  if (!db) return new Response(null, {status:503});
  const {data:{user}} = await db.auth.getUser();
  if (!user) return new Response(null,{status:401});
  const {data,error} = await db.rpc("publish_glossary_999");
  return error ? Response.json({error:error.code},{status:409}) : Response.json({published:data});
}
