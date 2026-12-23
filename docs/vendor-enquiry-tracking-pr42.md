# PR #42 — Vendor Enquiry Tracking

## Existing system discovered

The connected Supabase project already has a `public.vendor_enquiries` table with:
- `vendor_id`, `customer_id`, optional `listing_id`
- `message`, `status`, `created_at`
- RLS policies allowing customers to create enquiries for verified sellers, customers to read their own enquiries, and vendor owners to read/update enquiries for their own vendors.
- Existing notification and listing-enquiry count triggers.

There are currently 20 enquiry records in the table. This means PR #42 must extend and connect the existing feature rather than create a competing enquiries table.

## Gaps to close

1. Link a listing enquiry to the actual direct-message conversation, so the vendor can open the existing chat from the enquiry.
2. Make the first enquiry idempotent per buyer + listing. Follow-up messages and repeated opens must not increment listing enquiry counts.
3. Ensure messages sent through the existing Contact Seller flow create the enquiry record exactly once.
4. Build a vendor-facing Enquiries view with New, Pending and Responded filters/statuses, counts and conversation links.
5. Keep vendor access scoped to listings owned by that vendor; customers can see only their own enquiries; admin retains oversight.
6. Ensure notifications fire once when a new enquiry is created.
7. Do not count support conversations, career contacts or ordinary DMs as marketplace enquiries.

## Acceptance checks

- First contact by Buyer A about Listing X creates one enquiry.
- Reopening the same chat or sending more messages does not create another enquiry or increment the listing counter.
- Buyer B contacting Listing X creates a separate enquiry.
- Buyer A contacting Listing Y creates a separate enquiry.
- A vendor can only see enquiries for their own listings.
- The enquiry opens the matching existing chat, not a new duplicate conversation.
- Existing enquiry records remain intact.
- No production deploy is included in this PR.

## Implementation sequence

- Inspect existing table migrations, triggers, RLS and chat creation flow.
- Add only additive, backwards-compatible schema changes.
- Wire the first Contact Seller action to create/find the enquiry and bind the conversation.
- Add vendor dashboard UI and unread/new enquiry notifications.
- Test multi-buyer, multi-listing, repeated-contact, permissions and support-chat exclusion scenarios.
