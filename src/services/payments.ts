// Payment abstraction. Plug in Razorpay / UPI intent / Stripe here later.
// The UI only calls `startDonation` and reacts to the returned state —
// no fake "payment successful" confirmation is ever produced.

export type DonationProvider = "upi" | "gateway";

export type DonationSession =
  | { status: "not_configured"; amount: number; message: string }
  | { status: "redirect"; amount: number; url: string } // e.g. hosted checkout
  | { status: "upi_intent"; amount: number; upiUrl: string }; // e.g. upi://pay?...

export const PAYMENTS_ENABLED = false;

/** POST /api/donations/session — returns what the client should do next. */
export async function startDonation(amount: number, _provider: DonationProvider = "upi"): Promise<DonationSession> {
  await new Promise((r) => setTimeout(r, 450));
  if (!PAYMENTS_ENABLED) {
    return { status: "not_configured", amount, message: "UPI / Payment Gateway will be connected later." };
  }
  // Example of future implementation:
  // const res = await fetch("/api/donations/session", { method: "POST", body: JSON.stringify({ amount, provider }) });
  // return res.json();
  return { status: "not_configured", amount, message: "UPI / Payment Gateway will be connected later." };
}
