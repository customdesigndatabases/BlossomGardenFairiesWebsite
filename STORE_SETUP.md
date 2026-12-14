# Blossom Garden Fairies store release checklist

The approved homepage, Fairy Mail and Featured Story design are preserved. The Buy the Book and Books-page links open the shopping cart. The branch is for a Netlify Deploy Preview; merging to main should happen once after testing and configuration. No credentials belong in GitHub or in chat.

## Netlify environment (Functions/runtime scope)
Set variables under Project configuration > Environment variables. Use deploy-preview context for sandbox values; use production context for live values. Never make live secrets available to previews.

- STRIPE_SECRET_KEY: enter the sandbox Stripe API secret directly in Netlify for previews, and the live secret directly in Netlify for production.
- STRIPE_PRICE_PROMO: Stripe price ID for $14.99, one-time USD.
- STRIPE_PRICE_REGULAR: Stripe price ID for $15.99, one-time USD.
- BGF_GRAND_OPENING: true until the grand opening ends, false after.
- STRIPE_WEBHOOK_SECRET: the signing secret for the Stripe endpoint associated with this environment.
- BGF_ADMIN_PASSWORD: a unique, random password of 18 or more characters; username admin. Owner dashboard /admin.html.
- BGF_TAX_MODE: stripe only after you have configured appropriate tax registrations and agreed to any Stripe Tax fees. The production store fails closed without this setting.
- RESEND_API_KEY, BGF_FROM_EMAIL (verified sender), BGF_OWNER_EMAIL: actual customer and owner confirmation emails. Verify sending domain in Resend.
- TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, BGF_OWNER_PHONE: optional SMS to the owner. Confirm the sender and charges before setting these.
- BGF_LIVE_ENABLED: yes only after live configuration, stock, taxes, policies, notifications and testing are ready. Live checkout only runs on the approved blossomgardenfairies.com host.
- BGF_ALLOW_COUPONS: optional yes activates eligible Stripe promotion codes; leave unset at launch.

Stripe webhook endpoint: https://YOUR-DEPLOY-PREVIEW-HOST/.netlify/functions/store?action=webhook (sandbox); production https://blossomgardenfairies.com/.netlify/functions/store?action=webhook. Subscribe to checkout.session.completed and checkout.session.async_payment_succeeded. Use the correct signing secret for each endpoint. Stripe Dashboard is authoritative for refunds and disputes. Verify the bank account and business details directly in Stripe.

## Test
npm ci, npm test, npm run build. The automated integration test uses simulated Stripe responses and storage (not actual transactions). Live payment is not confirmed by a browser redirect; the server retrieves the Stripe session and validates status, amount and order identity. Stripe webhooks create verified paid orders and attempt notifications. Stripe test transactions never send external notices. Verify a real sandbox order from the deployed preview before publishing. 

The City/State/ZIP reference is from Free Zipcode Data / GeoNames (CC BY 3.0); it is not street-level USPS deliverability validation. Review address discrepancies in the admin dashboard. Club choices record requests for invitations, not paid memberships or active login accounts. Shipping arrival range of 3–10 business days is an estimate only; review shipping service and holidays. Customer consent to save a card is handled by Stripe. A future authenticated customer account or Stripe Link is needed for reuse across orders.

The checkout stores order contact and shipping details privately in Netlify Blobs, not in this public repository. Keep the admin password private. Review privacy, refund/return and shipping policies and inventory before enabling live payments. Stripe receipt email, Stripe Tax, email service and SMS services may have separate costs or requirements.
