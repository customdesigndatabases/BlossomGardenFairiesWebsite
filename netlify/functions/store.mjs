import {getStore} from '@netlify/blobs';
import {createService} from '../lib/store-core.mjs';
export default async (req)=>{
  const mode=/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY||'')?'live':'sandbox';
  return createService({env:process.env,store:getStore({name:'bgf-orders-'+mode,consistency:'strong'})})(req);
};
