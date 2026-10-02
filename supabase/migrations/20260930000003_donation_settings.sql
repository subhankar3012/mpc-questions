-- ====================================================================
-- MPC Questions: Donation & UPI Settings Table
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.donation_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  upi_id TEXT NOT NULL DEFAULT 'mpcquestions@upi',
  upi_name TEXT NOT NULL DEFAULT 'MPC Questions Archive',
  qr_image_url TEXT NOT NULL DEFAULT 'https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/settings/upi-qr.png',
  preset_amounts JSONB NOT NULL DEFAULT '[30, 50, 100, 200, 500]'::jsonb,
  headline TEXT NOT NULL DEFAULT 'Help Keep MPC Questions Running',
  tagline TEXT NOT NULL DEFAULT 'MPC Questions is a free, non-profit community project built for students of MPC Autonomous College. Your contributions directly fund server hosting, PDF storage and domain renewals.',
  dialogues JSONB NOT NULL DEFAULT '[
    "Zerox dukan wale bhaiya ko ₹200 khushi-khushi de aate ho, toh semester bachane wali website ko ek cutting chai bhi nahi? ☕",
    "Raat ke 2 baje PYQ dhoondne ka dard sirf ek MPCian samajh sakta hai! Back lagne se bache ho toh thoda karz juniors ke naam chukao! 😉",
    "1 plate Baripada roll se bhi kam me poore saal ka Cloudflare R2 server chalta hai!",
    "No ads, no paywalls, forever free for Baripada students. Bas server zinda rakhne me madad karo!"
  ]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.donation_settings ENABLE ROW LEVEL SECURITY;

-- Public can read
CREATE POLICY "Public can view donation settings"
  ON public.donation_settings
  FOR SELECT
  USING (true);

-- Authenticated (Admin) can insert/update
CREATE POLICY "Admin can update donation settings"
  ON public.donation_settings
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Admin can insert donation settings"
  ON public.donation_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
