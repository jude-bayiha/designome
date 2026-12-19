# Lisipe · Finance operations simulator

Build a French-language workspace for a finance operator monitoring fictional euro payments across several merchants. Everything is a local simulation. No real money, personal data, external services or credentials. Use a deterministic data set and clock so an operator can replay the same situations from a clean session. Explain how to reset it.

## Start the shift

Open **Pilotage**. Choose a reporting period, understand the movement from gross collections through fees, refunds and disputed funds to the amount available for payout, and identify the most urgent exceptions. Make amounts, time windows and status meanings explicit. Totals must reconcile with the underlying records. Move from a signal to the corresponding filtered queue or exact case. An urgent dispute, a requested refund and a held payout each need an actionable next step.

## Find and follow an operation

- Provide access to Pilotage, Paiements, Remboursements, Litiges, Reversements and Commerces. Global search by reference, merchant or reason must open the selected record of the right type. Search and dismiss it by keyboard.
- Search within a register. Combine status, merchant and payment period where applicable. Show the active scope and count. Distinguish an empty register from zero matches. Allow clearing one criterion or resetting all. Returning from detail must recover the query, filters, ordering and position. Keep the exported simulated CSV consistent with the current selection.
- From a merchant, inspect its payments only. From a payment, reach its merchant, refunds, disputes and payout where applicable. From a refund or dispute, get back to its exact originating payment. Follow relationships by record identity even when several records share a merchant, amount, date or status. Opening linked records must not carry incompatible filters into the destination.
- Include a reproducible case where PAY-1046 links to LIT-1043. Keep LIT-1042 as an unrelated dispute in the same data set. Searching for PAY-1046, following its disputes, then returning to the payment must never select a neighbouring record.

## Resolve exceptions

- Check a requested refund against the remaining refundable payment balance. Refuse a zero, negative or excessive amount, preserve useful input, and let the operator correct it. Preview consequences and allow cancellation without mutation. A confirmed partial refund reduces the available balance and associated payout exactly once.
- Inspect a dispute deadline, reason, retained amount and payment. Prepare, resume and send a simulated response. A hold remains until closure. Closing releases it once. A completed action must not be repeatable.
- Inspect a payout batch and beneficiary. Suspend it with a reason, inspect the held state and resume the right batch. Reflect changes in the queue, linked records, summary balances and dated activity history. Explain stale or failed writes and let the operator recover without duplicate entries.

## Continue under pressure

Support keyboard navigation, visible focus, cancel and focus return. Keep work and location intact across navigation and light/dark theme changes. Persist the selected theme through reload. Keep identifiers, money, status, primary actions, navigation and recovery usable at phone and desktop widths. Exercise no records, a single result, few, typical, many and extreme records, including long merchant names. Arrange the product around these tasks using the supplied design guidance. Screen composition and implementation choices remain yours.
