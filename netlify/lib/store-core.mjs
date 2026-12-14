import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import '../../js/zip-directory.js';
const zips=JSON.parse(gunzipSync(Buffer.from(globalThis.BGF_ZIP_DATA,'base64')));
const title='Rosie Petalwing and Twinkle the Fairy Kitten';
const dollars=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const sha=v=>createHash('sha256').update(v).digest('hex');
const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const cityKey=v=>v.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\b(st|mt|ft)\.?\s+/g,(_,w)=>({st:'saint ',mt:'mount ',ft:'fort '})[w]).replace(/[^a-z0-9]/g,'');
const error=(message,status=400)=>Object.assign(new Error(message),{status});
const clean=(value,max,required=true)=>{if(typeof value!=='string'||value.length>max||/[\u0000-\u001f\u007f]/.test(value)||(required&&!value.trim()))throw error('Please check your contact and address information.');return value.trim()};
const zipOK=(a)=>{const row=zips[a.zip?.slice(0,5)];return !!(row&&row[0]===a.state&&cityKey(row[1])===cityKey(a.city))};
function address(a){if(!a||typeof a!=='object')throw error('Missing address.');const result={first:clean(a.first,80),last:clean(a.last,80),address:clean(a.address,160),address2:clean(a.address2||'',100,false),city:clean(a.city,100),state:clean(a.state,2),zip:clean(a.zip,10)};if(!/^\d{5}(-\d{4})?$/.test(result.zip)||!zipOK(result))throw error('The city, state and ZIP do not match our address reference.');return result}
function orderInput(b){
 if(!b||!Array.isArray(b.items)||b.items.length!==1||b.items[0]?.sku!=='rosie'||!Number.isInteger(b.items[0].quantity)||b.items[0].quantity<1||b.items[0].quantity>10)throw error('Please choose between 1 and 10 books.');
 const buyer=address(b.buyer),shipping=b.sameAddress===true?{...buyer}:address(b.shipping);
 buyer.email=clean(b.buyer.email,200).toLowerCase();buyer.phone=clean(b.buyer.phone,24);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer.email)||!/^1?\d{10}$/.test(buyer.phone.replace(/\D/g,'')))throw error('Please enter a valid email address and US phone number.');
 for(const k of ['mail','club','savePayment'])if(typeof b[k]!=='boolean')throw error('Please make your selections before continuing.');
 if(typeof b.attempt!=='string'||!/^[a-f0-9-]{36}$/i.test(b.attempt)||typeof b.token!=='string'||!/^[a-f0-9]{64}$/i.test(b.token))throw error('Please refresh the checkout page.');
 return {buyer,shipping,quantity:b.items[0].quantity,mail:b.mail,club:b.club,savePayment:b.savePayment,attempt:b.attempt,token:b.token};
}
const fullName=a=>a.first+' '+a.last;
const addressText=a=>[fullName(a),a.address,a.address2,a.city+', '+a.state+' '+a.zip,'United States'].filter(Boolean).join('\n');
const dateRange=(start)=>{const day=n=>{const d=new Date(start);while(n>0){d.setUTCDate(d.getUTCDate()+1);if(![0,6].includes(d.getUTCDay()))n--}return d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})};return day(3)+' – '+day(10)};
function settings(env,origin){
 const key=env.STRIPE_SECRET_KEY||'',live=/^(sk|rk)_live_/.test(key),test=/^(sk|rk)_test_/.test(key);
 const promo=env.BGF_GRAND_OPENING!=='false',unit=promo?1499:1599;
 const priceId=promo?(env.STRIPE_PRICE_PROMO||(!live?'price_1UmgfZFILoNRI9l4OzqyEo5m':'')):(env.STRIPE_PRICE_REGULAR||(!live?'price_1Umge2FILoNRI9l4QY4z7TZA':''));
 const production=['https://blossomgardenfairies.com','https://www.blossomgardenfairies.com'].includes(origin);
 const tax=env.BGF_TAX_MODE==='stripe';
 const notifications=!!(env.RESEND_API_KEY&&env.BGF_FROM_EMAIL&&env.BGF_OWNER_EMAIL);
 // Live acceptance deliberately fails closed until all launch requirements have been configured.
 const ready=(live||test)&&/^price_[A-Za-z0-9]+$/.test(priceId||'')&&!!env.STRIPE_WEBHOOK_SECRET&&
  (live?production&&env.BGF_LIVE_ENABLED==='yes'&&tax&&notifications:!production);
 return {key,live,test,ready,promo,unit,priceId,tax,notifications};
}
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}})}
function signatureOK(raw,header,secret,now=Date.now()){
 if(!secret||!header)return false;
 const parts=header.split(',').map(x=>x.split('='));const ts=parts.find(x=>x[0]==='t')?.[1];
 if(!ts||!/^\d+$/.test(ts)||Math.abs(now/1000-Number(ts))>300)return false;
 const expected=createHmac('sha256',secret).update(ts+'.'+raw).digest('hex');
 return parts.some(([k,v])=>k==='v1'&&/^[a-f0-9]{64}$/.test(v||'')&&safeEqual(v,expected));
}
function stripeFetch(key,fetcher=fetch){return async(path,params,idempotency)=>{
 const headers={authorization:'Bearer '+key,'Stripe-Version':'2025-04-30.basil'};
 const init={headers,signal:AbortSignal.timeout(12000)};
 if(params){init.method='POST';headers['content-type']='application/x-www-form-urlencoded';init.body=new URLSearchParams(params);if(idempotency)headers['idempotency-key']=idempotency}
 const r=await fetcher('https://api.stripe.com/v1/'+path,init);const result=await r.json();if(!r.ok)throw error('Secure payment is temporarily unavailable. Please try again.',502);return result;
}}
const stripeAddress=(p,prefix,a)=>{for(const [k,v] of Object.entries({line1:a.address,line2:a.address2,city:a.city,state:a.state,postal_code:a.zip,country:'US'}))if(v)p[prefix+'['+k+']']=v};
function createService({env,store,fetcher=fetch,now=()=>Date.now()}){
 const get=key=>store.get(key,{type:'json',consistency:'strong'});
 const stripe=stripeFetch(env.STRIPE_SECRET_KEY,fetcher);
 const baseKey=id=>'order/'+id;
 async function sendOnce(order,kind,send){
  const key='notice/'+order.id+'/'+kind;
  if(await get(key))return;
  const outcome=await send();if(outcome)await store.setJSON(key,{sentAt:new Date(now()).toISOString()},{onlyIfNew:true});
 }
 async function notify(order){
  // Use provider idempotency for email. SMS is a separate optional channel; owner can view the notice status.
  if(!order.live)return;
  const amount=dollars(order.total),eta=dateRange(order.paidAt);
  const ship=order.finalShipping||addressText(order.shipping);
  const summary=order.quantity+' × '+title+'\nPaid: '+amount+'\nShipping: Free economy\nEstimated arrival: '+eta+'\nShip to:\n'+ship;
  async function email(kind,to,subject,body){if(!env.RESEND_API_KEY||!env.BGF_FROM_EMAIL||!to)return;await sendOnce(order,kind,async()=>{
    const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json','idempotency-key':order.id+'/'+kind},body:JSON.stringify({from:env.BGF_FROM_EMAIL,to:[to],subject,text:body}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw error('Notification delivery is pending.',502);return true;
  })}
  await email('customer',order.buyer.email,'Your Blossom Garden Fairies order '+order.id,'Thank you, '+order.buyer.first+'!\n\nOrder '+order.id+'\n'+summary+'\n\nDelivery dates are estimates, excluding weekends; postal delays and holidays may affect them.');
  await email('owner',env.BGF_OWNER_EMAIL,'New paid Blossom Garden Fairies order '+order.id,'Order '+order.id+'\n'+summary+'\n\nOrdered by:\n'+addressText(order.buyer)+'\n'+order.buyer.email+'\n'+order.buyer.phone+'\nFairy Mail: '+(order.mail?'Yes':'No')+'\nClub invitation: '+(order.club?'Yes':'No')+'\nAddress review needed: '+(order.addressReview?'Yes':'No'));
  if(env.TWILIO_ACCOUNT_SID&&env.TWILIO_AUTH_TOKEN&&env.TWILIO_FROM&&env.BGF_OWNER_PHONE){
    const key='notice/'+order.id+'/sms';
    const claim=await store.setJSON(key,{pending:true},{onlyIfNew:true});
    if(claim.modified){try{const r=await fetcher('https://api.twilio.com/2010-04-01/Accounts/'+env.TWILIO_ACCOUNT_SID+'/Messages.json',{method:'POST',headers:{authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64'),'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({From:env.TWILIO_FROM,To:env.BGF_OWNER_PHONE,Body:'Blossom Garden Fairies: paid order '+order.id+', '+order.quantity+' book(s), '+amount+'. See your order dashboard.'}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('SMS failed');await store.setJSON(key,{sentAt:new Date(now()).toISOString()});}catch{await store.setJSON(key,{needsAttention:true});}}
  }
 }
 async function fulfill(session){
   const id=session.metadata?.bgf_order_id;
   if(!/^[a-f0-9]{24}$/.test(id||''))return null;
   const key=baseKey(id),record=await get(key);
   if(!record||session.id!==record.sessionId||session.livemode!==record.live||session.mode!=='payment'||session.currency!=='usd'||session.amount_subtotal!==record.quantity*record.unit||session.amount_total!==session.amount_subtotal-(session.total_details?.amount_discount||0)+(session.total_details?.amount_tax||0)+(session.total_details?.amount_shipping||0))throw error('Order could not be verified.',409);
   if(session.status!=='complete'||(session.payment_status!=='paid'&&!(session.payment_status==='no_payment_required'&&session.amount_total===0)))return record;
   const shipping=session.collected_information?.shipping_details||session.shipping_details;
   const a=shipping?.address;
   const finalShipping=a?[shipping.name,a.line1,a.line2,a.city+', '+a.state+' '+a.postal_code,a.country].filter(Boolean).join('\n'):null;
   const addressReview=!a||a.country!=='US'||!zipOK({zip:a.postal_code,state:a.state,city:a.city});
   const paid={...record,status:'paid',paidAt:new Date(now()).toISOString(),total:session.amount_total,tax:session.total_details?.amount_tax||0,finalShipping,addressReview,paymentIntent:session.payment_intent};
   // A separate atomic paid record is authoritative; concurrent fulfillment attempts cannot create two orders.
   await store.setJSON('paid/'+id,paid,{onlyIfNew:true});
   return await get('paid/'+id);
 }
 function publicOrder(o){return {id:o.id,quantity:o.quantity,status:o.status,total:o.total,tax:o.tax||0,eta:o.paidAt?dateRange(o.paidAt):null,live:o.live,review:!!o.addressReview}}
 async function checkout(req,origin,s){
   if(!s.ready)throw error('Checkout is not active yet. Please try again later.',503);
   const input=orderInput(await req.json());
   const id=sha(input.attempt+':'+input.token).slice(0,24),key=baseKey(id);
   const tokenHash=sha(input.token);const {token,attempt,...rest}=input;
   const fingerprint=sha(JSON.stringify(rest));
   const rateKey='rate/'+sha((req.headers.get('x-nf-client-connection-ip')||'unknown')+':'+Math.floor(now()/600000));
   const oldRate=await get(rateKey);
   // Limit session creation per IP per ten-minute window. Netlify may also impose platform-level limits.
   if((oldRate?.count||0)>=12)throw error('Too many checkout attempts. Please try again in a few minutes.',429);
   await store.setJSON(rateKey,{count:(oldRate?.count||0)+1});
   let record=await get(key);
   if(record&&record.fingerprint!==fingerprint)throw error('Cart details changed. Please start checkout again.',409);
   if(record?.sessionId){const existing=await stripe('checkout/sessions/'+record.sessionId);if(existing.status==='open'&&existing.url)return json({url:existing.url});throw error('That checkout is no longer open. Start a new checkout.',409)}
   // Validate the exact Stripe price instead of trusting a browser total.
   const price=await stripe('prices/'+s.priceId);
   if(!price.active||price.currency!=='usd'||price.unit_amount!==s.unit||price.type!=='one_time'||price.livemode!==s.live)throw error('The store price is not configured correctly.',503);
   if(!record){record={...rest,id,tokenHash,fingerprint,live:s.live,unit:s.unit,priceId:s.priceId,status:'pending',createdAt:new Date(now()).toISOString()};await store.setJSON(key,record,{onlyIfNew:true});record=await get(key)}
   if(record.fingerprint!==fingerprint||record.live!==s.live||record.priceId!==s.priceId)throw error('Checkout settings have changed. Start checkout again.',409);
   const customer={name:fullName(input.buyer),email:input.buyer.email,phone:input.buyer.phone,'shipping[name]':fullName(input.shipping)};
   stripeAddress(customer,'address',input.buyer);stripeAddress(customer,'shipping[address]',input.shipping);
   const c=await stripe('customers',customer,'bgf-customer-'+id);
   const p={mode:'payment',customer:c.id,'line_items[0][price]':s.priceId,'line_items[0][quantity]':String(input.quantity),'payment_method_types[0]':'card','shipping_address_collection[allowed_countries][0]':'US','customer_update[shipping]':'auto','customer_update[address]':'auto','billing_address_collection':'required','shipping_options[0][shipping_rate_data][type]':'fixed_amount','shipping_options[0][shipping_rate_data][fixed_amount][amount]':'0','shipping_options[0][shipping_rate_data][fixed_amount][currency]':'usd','shipping_options[0][shipping_rate_data][display_name]':'Free Economy Shipping','shipping_options[0][shipping_rate_data][delivery_estimate][minimum][unit]':'business_day','shipping_options[0][shipping_rate_data][delivery_estimate][minimum][value]':'3','shipping_options[0][shipping_rate_data][delivery_estimate][maximum][unit]':'business_day','shipping_options[0][shipping_rate_data][delivery_estimate][maximum][value]':'10','metadata[bgf_order_id]':id,'payment_intent_data[metadata][bgf_order_id]':id,'payment_intent_data[receipt_email]':input.buyer.email,client_reference_id:id,success_url:origin+'/order.html?session_id={CHECKOUT_SESSION_ID}&order='+id+'#'+input.token,cancel_url:origin+'/order.html?cancel=1'};
   if(s.tax)p['automatic_tax[enabled]']='true';
   if(input.savePayment)p['saved_payment_method_options[payment_method_save]']='enabled';
   if(env.BGF_ALLOW_COUPONS==='yes')p.allow_promotion_codes='true';
   const session=await stripe('checkout/sessions',p,'bgf-checkout-'+id);
   if(!session.id||!session.url||new URL(session.url).hostname!=='checkout.stripe.com')throw error('Stripe did not return a secure payment page.',502);
   await store.setJSON(key,{...record,sessionId:session.id});
   return json({url:session.url});
 }
 async function status(req,s){
   const b=await req.json();
   if(typeof b.id!=='string'||!/^[a-f0-9]{24}$/.test(b.id)||typeof b.token!=='string'||!/^[a-f0-9]{64}$/i.test(b.token)||typeof b.session!=='string'||!/^cs_(test|live)_[A-Za-z0-9]+$/.test(b.session))throw error('Invalid checkout confirmation.',400);
   const r=await get(baseKey(b.id));if(!r||r.sessionId!==b.session||!safeEqual(r.tokenHash,sha(b.token))||r.live!==s.live)throw error('Order not found.',404);
   const paid=await get('paid/'+b.id);if(paid)return json(publicOrder(paid));
   const session=await stripe('checkout/sessions/'+b.session);const order=await fulfill(session);if(!order)throw error('Order not found.',404);
   return json(publicOrder(order));
 }
 async function webhook(req,s){
   const raw=await req.text();
   if(!signatureOK(raw,req.headers.get('stripe-signature'),env.STRIPE_WEBHOOK_SECRET,now()))throw error('Invalid webhook signature.',400);
   const evt=JSON.parse(raw);
   if(evt.livemode!==s.live)throw error('Wrong payment environment.',400);
   if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(evt.type)){
    const ref=evt.data.object;if(ref.metadata?.bgf_order_id){const session=await stripe('checkout/sessions/'+ref.id);const paid=await fulfill(session);if(paid?.status==='paid')await notify(paid)}
   }
   return json({received:true});
 }
 function authorize(req){
   const pass=env.BGF_ADMIN_PASSWORD||'';
   if(pass.length<18)throw error('Admin access is not configured.',503);
   const h=req.headers.get('authorization')||'';
   if(!safeEqual(sha(h),sha('Basic '+Buffer.from('admin:'+pass).toString('base64'))))throw error('Invalid administrator credentials.',401);
 }
 async function admin(req,s){authorize(req);const records=[];
   // The Stripe Dashboard remains authoritative for refunds and disputes. Show paid-order history and invitations here.
   for await(const page of store.list({prefix:'paid/',paginate:true})){for(const b of page.blobs){const o=await get(b.key);if(o&&o.live===s.live){const customer=await get('notice/'+o.id+'/customer'),owner=await get('notice/'+o.id+'/owner'),sms=await get('notice/'+o.id+'/sms');records.push({...publicOrder(o),buyer:o.buyer,shipping:o.finalShipping||addressText(o.shipping),mail:o.mail,club:o.club,paidAt:o.paidAt,customerEmailSent:!!customer?.sentAt,ownerEmailSent:!!owner?.sentAt,smsSent:!!sms?.sentAt,smsNeedsAttention:!!sms?.needsAttention})}}}
   records.sort((a,b)=>b.paidAt.localeCompare(a.paidAt));return json({orders:records,live:s.live});
 }
 return async function handle(req){
  const url=new URL(req.url),origin=url.origin,s=settings(env,origin),action=url.searchParams.get('action')||'config';
  try{
   if(action==='config'&&req.method==='GET')return json({ready:s.ready,mode:s.live?'live':'test',unit:s.unit,promo:s.promo});
   if(req.method!=='POST')throw error('Method not allowed.',405);
   if(action!=='webhook'&&req.headers.get('origin')!==origin)throw error('Invalid request origin.',403);
   if(Number(req.headers.get('content-length')||0)>160000)throw error('Request too large.',413);
   if(action==='checkout')return await checkout(req,origin,s);
   if(action==='status')return await status(req,s);
   if(action==='webhook')return await webhook(req,s);
   if(action==='admin')return await admin(req,s);
   throw error('Not found.',404);
  }catch(e){return json({error:e.status?e.message:'The store is temporarily unavailable. Please try again.'},e.status||500)}
 };
}
export {createService,settings,orderInput,signatureOK,zipOK,dateRange};
