// Offline regression tests; no Supabase credentials or network.
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../biblioteca/private-pages.js',import.meta.url),'utf8');
const {privatePages}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const id='12345678-1234-1234-1234-123456789abc';
const webp=()=>new Blob([Buffer.from('52494646220000005745425056503820160000003001009d012a010001000eC0fe25a4000370000000','hex')],{type:'image/webp'});
function mock(download=async()=>({data:webp()}),rpc=async()=>({data:[{ordinal:1,width_px:100,height_px:200}]})){
 return {rpc,storage:{from(bucket){assert.equal(bucket,'gmv-private-pages');return {download}}}};
}
test('invalid identifiers and ordinals never reach storage',async()=>{
 const t=privatePages(mock(async()=>assert.fail('unexpected download')));
 await assert.rejects(t.page('../secret',1));
 for(const n of [0,-1,1.5,Infinity])await assert.rejects(t.page(id,n));
});
test('manifest rejects missing or noncontiguous pages',async()=>{
 for(const data of [[],[{ordinal:2,width_px:100,height_px:200}],[{ordinal:1,width_px:0,height_px:200}]]){
  await assert.rejects(privatePages(mock(undefined,async()=>({data}))).manifest(id));
 }
});
test('denial and invalid binary cannot become object URLs',async()=>{
 for(const result of [{error:{message:'denied'}},{data:new Blob(['<html>error</html>'])}]){
  await assert.rejects(privatePages(mock(async()=>result)).page(id,1));
 }
});
test('clear invalidates in-flight download',async()=>{
 let resolve;
 const t=privatePages(mock(()=>new Promise(r=>{resolve=r})));
 const pending=t.page(id,1);t.clear();resolve({data:webp()});
 await assert.rejects(pending,/Reader closed/);
});
test('clear invalidates in-flight manifest',async()=>{
 let resolve;
 const t=privatePages(mock(undefined,()=>new Promise(r=>{resolve=r})));
 const pending=t.manifest(id);t.clear();resolve({data:[{ordinal:1,width_px:100,height_px:200}]});
 await assert.rejects(pending,/Reader closed/);
});
test('authorized page uses expected path and releases local URL',async()=>{
 const t=privatePages(mock(async path=>{assert.equal(path,id+'/1.webp');return {data:webp()}}));
 const url=await t.page(id,1);
 assert.match(url,/^blob:/);t.release(url);
 await assert.rejects(fetch(url));
});

test('decoder rejection prevents exposure of malformed images',async()=>{
 const original=globalThis.createImageBitmap;
 try {
  globalThis.createImageBitmap=async()=>{throw Error('decode failed')};
  await assert.rejects(privatePages(mock()).page(id,1),/Invalid page image/);
 } finally {
  if(original===undefined)delete globalThis.createImageBitmap;
  else globalThis.createImageBitmap=original;
 }
});
test('closing reader during decoding rejects page and closes bitmap',async()=>{
 const original=globalThis.createImageBitmap;
 let finish, started, closed=false;
 const ready=new Promise(r=>{started=r});
 try {
  globalThis.createImageBitmap=()=>new Promise(r=>{finish=r;started()});
  const t=privatePages(mock());
  const pending=t.page(id,1);
  await ready;
  t.clear();
  finish({close(){closed=true}});
  await assert.rejects(pending,/Reader closed/);
  assert.equal(closed,true);
 } finally {
  if(original===undefined)delete globalThis.createImageBitmap;
  else globalThis.createImageBitmap=original;
 }
});
