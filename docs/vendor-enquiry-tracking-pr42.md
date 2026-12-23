# PR #42 — Vendor Enquiry Tracking

## Implemented
- Extends the existing `vendor_enquiries` table; does not create a competing table.
- Links a marketplace enquiry to the existing direct-message conversation.
- Creates one enquiry per buyer + listing from the first product-context message.
- Follow-up messages do not create duplicate enquiry rows.
- A vendor reply changes a new enquiry to `responded`.
- Vendor dashboard lists enquiries for the signed-in vendor only, with All, New / Pending, Responded and Closed filters, counts, customer/listing details, and a button to open the matching conversation.
- Vendors can mark an enquiry closed.
- Platform administrator badge uses the stable admin account ID, so all viewers see gold; other verified accounts remain blue.
- Migration removes duplicate legacy listing-count and seller-notification triggers while retaining one listing counter and one notification linked to the chat.
- Existing enquiry rows and RLS policies are preserved.

## Verified against the connected database schema
- `vendor_enquiries` already existed with 20 rows and statuses `new`, `responded`, `closed`.
- `messages.listing_id`, `conversations.user_a/user_b`, `vendors.owner_id`, `listings.is_available/sale_status`, and the notification columns used by the migration exist.
- The old listing-count triggers both incremented `listings.order_count`; the migration removes the older trigger and keeps the timestamp-aware trigger.
- Existing duplicate check for buyer + listing pairs returned no duplicates before the unique index was added.

## Acceptance checks still required
- Preview build and end-to-end buyer → seller enquiry flow.
- Buyer A + Listing X creates one enquiry; Buyer B + Listing X creates a separate one.
- Buyer A + Listing Y creates a separate one.
- Follow-up messages and repeated chat opens do not increment counts again.
- Seller can only view and update enquiries for their own vendor account.
- Seller reply changes status to Responded; seller can close an enquiry.
- Support chats, career contacts and ordinary DMs never create marketplace enquiries.
- Verify the gold admin badge from a non-admin account.

## Deployment safety
- PR #42 migration has not been applied to production.
- No production deployment has been triggered.
- PR #42 remains stacked on PR #41 for combined preview testing.
