import test from 'node:test';
import assert from 'node:assert/strict';
import {attemptPasswordLogin,verifyAdmin,passwordLoginConfigured} from '../server/auth.js';

const env={ADMIN_PASSWORD:'senha-forte-de-teste-123'};
const req=(headers={})=>new Request('https://kardlgeek.pages.dev/api/admin/login',{method:'POST',headers});

test('login por senha exige ADMIN_PASSWORD com 12+ caracteres',()=>{
  assert.equal(passwordLoginConfigured({}),false);
  assert.equal(passwordLoginConfigured({ADMIN_PASSWORD:'curta'}),false);
  assert.equal(passwordLoginConfigured(env),true);
});

test('senha correta gera cookie de sessão válido',async()=>{
  const result=await attemptPasswordLogin(req(),env,'senha-forte-de-teste-123');
  assert.ok(result.cookie?.startsWith('klg_admin_session=v1.'));
  assert.match(result.cookie,/HttpOnly/);
  const cookie=result.cookie.split(';')[0];
  const user=await verifyAdmin(new Request('https://kardlgeek.pages.dev/api/admin/me',{headers:{cookie}}),env);
  assert.equal(user.via,'password');
});

test('senha errada e cookie adulterado são rejeitados',async()=>{
  const result=await attemptPasswordLogin(req({'cf-connecting-ip':'203.0.113.9'}),env,'senha-errada');
  assert.equal(result.status,401);
  const user=await verifyAdmin(new Request('https://kardlgeek.pages.dev/api/admin/me',{headers:{cookie:'klg_admin_session=v1.9999999999.adulterado'}}),env);
  assert.equal(user,null);
});
