# CampusFlow — Storefront User Guide

How students order from a campaign. No account is required.

## 1. Find a campaign

- Open the home page or **Campaigns** — active published campaigns are listed with
  organization, university, starting price and closing time (Malaysia Time).
- Use search (campaign or organization name) and the university/category filters.
- Closed campaigns show a "Closed" badge and are hidden by default.

## 2. Open a campaign storefront

Each campaign has a shareable link of the form
`/shop/<organization>/<campaign>` — organizers can paste it straight into a
WhatsApp group. The storefront shows the campaign description, ordering deadline,
collection information, and every product with variants, prices and stock.

## 3. Pick products

- Tap a product card to open the detail dialog.
- Choose the variant (e.g. Regular / Large), set quantity, and optionally add a
  customization note if the product supports it (e.g. "less ice").
- Sold-out variants are disabled; stock counts are shown live.
- **Add to cart.**

## 4. Cart

- The cart button in the header shows your item count; open it to review, change
  quantities or remove items. Your cart persists across page refreshes.
- One checkout is for **one campaign only**. If you add items from a different
  campaign, CampusFlow asks whether to replace your cart or keep the current one.

## 5. Checkout

- Review items and the total (all prices in MYR, computed from integer sen).
- Enter your **name** (used for collection) and optionally a contact.
- Payment happens **on collection** — pay the organizers directly. Orders are not
  marked paid until an organizer verifies your payment.
- Confirm the order. No account is created; a secure anonymous session is used.

## 6. Confirmation

After the order is confirmed you receive:

- An **order reference** (e.g. `CF-TESTFOO-0001`) — copyable.
- A **collection code** — show it when collecting. Save it (screenshot or write it
  down). If lost, you can retrieve a new one from the tracking page.

## 7. Track your order

- Keep the **tracking link** from your confirmation (or bookmark it): it looks like
  `/order/<tracking-code>` and is the secure key to your order.
- The tracking page shows the live fulfillment timeline (pending → confirmed →
  preparing → ready → collected), payment status, and your collection code.
- The page refreshes automatically; you can also press refresh.
- Your order reference alone does **not** grant tracking access — only the link does.
