# Mechamo Firestore Security Specification

## 1. Data Invariants
- Zero hardcoded email addresses or demo PIN bypasses anywhere in rules or application code.
- Authoritative roles (`admin`, `mechanic`, `delivery`, `agent`) live solely in `/staff_roles/{uid}` with `active == true`. Clients cannot self-assign or elevate roles.
- `/users/{uid}` holds private PII (`email`, `phone`, `default_address`) and is readable only by the owning UID or an active `admin`.
- `/bookings/{bookingId}` is readable only by its `customer_id`, its `assigned_agent_id` (active mechanic), or an active `admin`.
- Mechanics can only update estimation/accept/cancel fields on their own assigned, non-terminal bookings. They cannot modify catalog collections, prices, or customer assignments.
- Delivery agents can only advance `status`, `currentStepIndex`, and `paymentStatus` on their own assigned, non-terminal `/part_orders/{orderId}`. They cannot modify catalog collections or order items/totals.
- Catalog collections (`/catalog_models`, `/catalog_parts`, `/catalog_services`) are publicly readable and writable only by active `admin`.
- Terminal records (`Completed`, `Cancelled`, `Delivered`) are locked against non-admin updates.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated read of `/bookings/{id}` -> **PERMISSION_DENIED**
2. Customer self-registering `/users/{uid}` with `role: "admin"` -> **PERMISSION_DENIED**
3. Customer self-creating `/staff_roles/{uid}` with `role: "admin"` -> **PERMISSION_DENIED**
4. Customer escalating existing `/users/{uid}` from `customer` to `admin` -> **PERMISSION_DENIED**
5. Customer creating booking on behalf of another `customer_id` -> **PERMISSION_DENIED**
6. Customer creating booking with pre-approved estimate or `payment_status: "Paid"` -> **PERMISSION_DENIED**
7. Customer modifying `cost_items` or `assigned_agent_id` on their own booking -> **PERMISSION_DENIED**
8. Customer A reading or modifying Customer B's booking or profile -> **PERMISSION_DENIED**
9. Mechanic reading another mechanic's booking or modifying `/catalog_parts` -> **PERMISSION_DENIED**
10. Mechanic modifying a `Completed` or `Cancelled` booking -> **PERMISSION_DENIED**
11. Delivery agent modifying `totalAmount`, `items`, or another delivery agent's order -> **PERMISSION_DENIED**
12. Shadow-field / oversized ID injection (`id: "A".repeat(200)`, extra `isAdmin: true` field) -> **PERMISSION_DENIED**
