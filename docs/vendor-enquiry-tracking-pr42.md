# PR #42 — Vendor Enquiry Tracking

## Implemented
- Extends the existing `vendor_enquiries` table; does not create a competing table.
- Links a marketplace enquiry to the actual direct-message conversation.
- Creates one conversation-linked enquiry per buyer + listing from the first product-context message; follow-up messages do not create duplicate enquiry rows.
- Vendor replies in the linked conversation move a new enquiry to `responded`.
- Vendor dashboard lists enquiries for the signed-in vendor only, with All, New / Pending, Responded and Closed filters, counts, customer/listing details, direct conversation opening, and a close action.
- Dashboard groups legacy duplicate buyer/listing records into one visible entry while showing the number of preserved historical records.
- Platform administrator badge uses the stable admin account ID, so all viewers see gold; other verified accounts remain blue.
- Migration removes duplicate legacy listing-count and seller-notification triggers while retaining one listing counter and one chat-linked seller notification.
- Existing enquiry rows and RLS policies are preserved.

## Verified against the connected database
- Existing `vendor_enquiries` table has 20 rows with statuses `new`, `responded`, and `closed`.
- Confirmed required columns on messages, conversations, vendors, listings, and notifications.
- Confirmed two legacy listing-count triggers both incremented `listings.order_count`; the older trigger is removed by the migration.
- Found legacy repeated buyer/listing entries (13 listing rows across 7 distinct buyer/listing pairs). They are not deleted. The unique index applies only to new conversation-linked records, while the dashboard groups the old records into one visible buyer/listing entry.

## Acceptance checks still required
- Preview build and end-to-end buyer → seller enquiry flow.
- Buyer A + Listing X creates one enquiry; Buyer B + Listing X creates a separate enquiry.
- Buyer A + Listing Y creates a separate enquiry.
- Follow-up messages and repeated chat opens do not increment counts again.
- Seller can only view and update enquiries for their own vendor account.
- Seller reply changes status to Responded; seller can close an enquiry.
- Support chats, career contacts and ordinary DMs never create marketplace enquiries.
- Verify the gold admin badge from a non-admin account.

## Deployment safety
- PR #42 is now based directly on current `main`; it is no longer stacked on PR #41.
- The direct-conversation restore RPC was applied separately to the connected production database as a targeted fix. The full vendor-enquiry tracking migration in this PR remains pending and has not been applied to production.
- No PR #42 production deployment has been triggered.
- A preview build has been requested from the reconciled branch; its final build result must be checked before merge.
