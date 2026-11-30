// Node 18+. Run only against an isolated Supabase test project.
// Tokens must be short-lived user JWTs, never service_role. No writes.
import assert from 'node:assert/strict';
const e = process.env;
const required = ['QA_SUPABASE_URL','QA_ANON_KEY','QA_ENTITLED_JWT','QA_UNENTITLED_JWT','QA_PRIVATE_OBJECT','QA_PUBLIC_OBJECT','QA_ORIGINAL_PDF_OBJECT'];
for (const k of required) assert.ok(e[k], 'Missing '+k);
assert.equal(e.QA_CONFIRM_ISOLATED,'yes','Confirm isolated environment');
const base = new URL(e.QA_SUPABASE_URL);
assert.equal(base.protocol,'https:');
function claims(token) { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()); }
for (const k of ['QA_ENTITLED_JWT','QA_UNENTITLED_JWT']) {
 const c=claims(e[k]); assert.equal(c.role,'authenticated'); assert.ok(c.sub); assert.ok(c.exp>Date.now()/1000);
}
assert.notEqual(claims(e.QA_ENTITLED_JWT).sub,claims(e.QA_UNENTITLED_JWT).sub);
async function check(label, path, token, allowed, publicRoute=false) {
 const encoded=path.split('/').map(encodeURIComponent).join('/');
 const url=new URL('/storage/v1/object/'+(publicRoute?'public/':'authenticated/')+encoded,base);
 const headers={apikey:e.QA_ANON_KEY};
 if(token) headers.Authorization='Bearer '+token;
 const res=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(allowed) assert.equal(res.status,200,label);
 else {
  // Storage may wrap an authorization error in HTTP 400. Never accept
  // an arbitrary bad request as proof of authorization.
  if (res.status === 400) {
   const body = await res.json();
   const code = String(body.statusCode ?? '');
   const error = String(body.error ?? '');
   assert.ok(['401','403','404'].includes(code) ||
     /^(Unauthorized|Forbidden|AccessDenied|Not Found|NoSuchKey)$/i.test(error),
     label+': unclassified HTTP 400');
  } else assert.ok([401,403,404].includes(res.status),label+': unexpected '+res.status);
 }
 if(res.body && !res.bodyUsed) await res.body.cancel();
 console.log('PASS '+label);
}
await check('entitled private page',e.QA_PRIVATE_OBJECT,e.QA_ENTITLED_JWT,true);
await check('anonymous private page',e.QA_PRIVATE_OBJECT,null,false);
await check('unentitled private page',e.QA_PRIVATE_OBJECT,e.QA_UNENTITLED_JWT,false);
await check('public route private page',e.QA_PRIVATE_OBJECT,null,false,true);
await check('unrelated public resource',e.QA_PUBLIC_OBJECT,null,true,true);
await check('original PDF public route',e.QA_ORIGINAL_PDF_OBJECT,null,false,true);
await check('original PDF reader route',e.QA_ORIGINAL_PDF_OBJECT,e.QA_ENTITLED_JWT,false);
// Original PDF path must be a known existing fixture, not a guessed path.
// Verify its existence independently in the isolated administrator console.
// A 404 alone cannot distinguish a missing fixture from a hidden object.
// These checks do not establish security of signed URLs or application endpoints.
