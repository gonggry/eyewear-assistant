import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const data=name=>JSON.parse(gunzipSync(readFileSync('js/data/'+name+'.json.gz')));
test('Product catalog and knowledge index',()=>{
 const p=data('products'), k=data('kb');
 assert.equal(p.products.length,5505);
 assert.equal(k.docs.length,26);
 assert.equal(k.chunks.length,1047);
 assert.ok(k.chunks.every(c=>c.text&&c.docId));
 assert.ok(p.products.every(x=>x.sku&&x.priceMax>=x.priceMin));
});
