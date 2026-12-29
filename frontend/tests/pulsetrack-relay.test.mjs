import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/pulsetrack.js";
const id = "b442a6c3-d1a3-4162-8b03-4202448d5560";
const event = {project_id:id,event_id:crypto.randomUUID(),anonymous_id:crypto.randomUUID(),user_id:crypto.randomUUID(),event_name:"login_success",timestamp:new Date().toISOString(),properties:{email:"must-not-forward"}};
async function call(req) {
  const result = {};
  const res = {setHeader(){},status(code){result.code=code;return this;},json(value){result.value=value;return this;}};
  await handler(req,res); return result;
}
test("allows only expected origin and events; forwards no browser credentials or private fields", async () => {
  const original = globalThis.fetch; let calls=0;
  globalThis.fetch = async (url,options) => { calls++; assert.equal(url,"https://pulse-track-tau.vercel.app/api/v1/track/batch"); assert.deepEqual(options.headers,{"Content-Type":"application/json"}); const forwarded=JSON.parse(options.body).events[0]; assert.deepEqual(forwarded.properties,{method:"email_password"}); assert.equal(forwarded.user_id,event.user_id); return new Response("{}",{status:200}); };
  try {
    const req={method:"POST",headers:{origin:"https://hireloop-bay.vercel.app",cookie:"private",authorization:"private"},body:{events:[event]}};
    assert.equal((await call({...req,method:"GET"})).code,405);
    assert.equal((await call({...req,headers:{origin:"https://elsewhere.example"}})).code,403);
    assert.equal((await call({...req,body:{events:[{...event,user_id:"raw-email"}]}})).code,400);
    assert.equal((await call(req)).code,200);
    assert.equal(calls,1);
    globalThis.fetch=async()=>new Response("rate limited",{status:429});
    assert.equal((await call(req)).code,502);
  } finally { globalThis.fetch=original; }
});
