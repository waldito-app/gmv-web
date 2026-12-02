// Run: node --test biblioteca-dev/test-reader-navigation.mjs
// No network, credentials, browser or paid services.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../biblioteca/reader.js',import.meta.url),'utf8');
const stub=source.replace("import {privatePages} from './private-pages.js';","const privatePages = db => db.transport;");
const {createReader}=await import('data:text/javascript;base64,'+Buffer.from(stub).toString('base64'));
test('covers, desktop spreads, mobile, account change and cleanup',async()=>{
 const node=(tag)=>({tag,style:{},children:[],textContent:'',replaceChildren(...v){this.children=v},setAttribute(){},removeAttribute(){},setCustomValidity(){},addEventListener(){},removeEventListener(){},focus(){},async decode(){}});
 const media={matches:false,addEventListener(_e,fn){this.change=fn},removeEventListener(){this.change=null}};
 globalThis.document={createElement:node};
 globalThis.matchMedia=()=>media;
 const saved=new Map();
 globalThis.localStorage={setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)};
 const root=node('root');let auth,unsubscribed=false;const released=[];let rejectPage=null;
 const db={transport:{clear(){},release(u){released.push(u)},async manifest(){return Array.from({length:6},(_,i)=>({ordinal:i+1}))},async page(_id,n){if(n===rejectPage)throw Error('Denied');return 'page-'+n}},auth:{onAuthStateChange(fn){auth=fn;return {data:{subscription:{unsubscribe(){unsubscribed=true}}}}}}};
 const reader=createReader(db,root);
 const [prev,next,jump,go,retry,status,spread]=root.children;
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const visible=()=>spread.children.filter(n=>n.tag==='img').map(n=>n.src);
 await reader.open('book',{user:{id:'A',email:'a@example.test'}});
 assert.deepEqual(visible(),['page-1']);
 rejectPage=3;next.onclick();await settle();assert.deepEqual(visible(),[]);assert.equal(retry.hidden,false);assert.equal(saved.get('gmv:bookmark:A:book'),'1');assert.ok(released.includes('page-2'));rejectPage=null;retry.onclick();await settle();assert.deepEqual(visible(),['page-2','page-3']);assert.equal(retry.hidden,true);
 next.onclick();await settle();assert.deepEqual(visible(),['page-4','page-5']);
 next.onclick();await settle();assert.deepEqual(visible(),['page-6']);assert.equal(next.disabled,true);
 prev.onclick();await settle();assert.deepEqual(visible(),['page-4','page-5']);
 media.matches=true;media.change();await settle();assert.deepEqual(visible(),['page-4']);
 next.onclick();await settle();assert.deepEqual(visible(),['page-5']);
 assert.equal(saved.get('gmv:bookmark:A:book'),'5');
 auth('SIGNED_IN',{user:{id:'B'}});assert.deepEqual(visible(),[]);assert.equal(next.disabled,true);
 assert.ok(released.includes('page-5'));reader.destroy();assert.equal(unsubscribed,true);assert.equal(root.children.length,0);
});
