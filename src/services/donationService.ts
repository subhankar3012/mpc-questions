import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface DonationSettings {
  id: string;
  upi_id: string;
  upi_name: string;
  qr_image_url: string;
  preset_amounts: number[];
  headline: string;
  tagline: string;
  dialogues: string[];
  is_active: boolean;
  updated_at?: string;
}

export const DEFAULT_DIALOGUES: string[] = [
  "PYQ ମାଗଣା ଅଛି ଭାଇ, କିନ୍ତୁ server ମାଗଣାରେ ଚାଲେନି । ଗୋଟେ ଚା’ ଖୁଆଇଦିଅ । ☕",
  "କାଲି exam, ଆଜି syllabus ଖୋଲିଲ? 😭 କମ୍ ସେ କମ୍ PYQ ଟା ମାଗଣା ରହିବାକୁ ଦିଅ ।",
  "Back ରୁ ବଞ୍ଚିବା ପାଇଁ ଦୁଆ ବି ଦରକାର, PYQ ବି ଦରକାର । Website କୁ ଚା’ ଖୁଆଇଦେଲେ ଦୁଆ bonus ରେ ମିଳିବ । 😂",
  "Google ରେ 47ଟା tab ଖୋଲିବା ଠାରୁ MPC Questions ଖୋଲିଦେଲେ ହେଇଗଲା । ଏବେ ଯେତେବେଳେ ମିଳିଗଲା, ଗୋଟେ cutting chai ତ ବନେ । ☕",
  "Notes senior ଠାରୁ, PYQ MPC Questions ଠାରୁ… ଏବେ support ଟା ତୁମ ଠାରୁ । 😌",
  "₹10 ରେ କ’ଣ ମିଳିବ? ଗୋଟେ samosa ବି ନୁହେଁ… କିନ୍ତୁ ଆମ archive ଟା ଆଉ କିଛି ଦିନ ଚାଲିପାରିବ । 😂",
  "ତୁମର ₹20 କୌଣସି startup କୁ unicorn କରିଦେବନି, କିନ୍ତୁ MPC Questions ର server bill ଭରିବାରେ ସାହାଯ୍ୟ କରିବ । 🫡",
  "Exam ର ଗୋଟେ ଦିନ ପୂର୍ବରୁ website ମନେ ପଡ଼ିଲା? ଆମକୁ ବି ତୁମେ ମନେ ପଡ଼ିଗଲ । 😂",
  "ପଢ଼ା ହେଉ କି ନହେଉ, PYQ ତ ଦରକାର! ଗୋଟେ ଚା’ ଖୁଆଇଦିଅ, archive ଚାଲିବ । ☕",
  "Exam ପୂର୍ବରୁ PYQ ମିଳିଗଲା ତ? ଏବେ ଆମକୁ ଗୋଟେ cutting chai ଦେଇଦିଅ । 😂",
  "₹10 ରେ ବହୁତ କିଛି ମିଳେନି… କିନ୍ତୁ ଆମ archive ଚାଲି ରହିପାରେ । ☕",
  "କାଲି exam, ଆଜି PYQ search? ଆମେ ବୁଝୁଛୁ ଭାଇ । 😭",
  "କାଲି exam ଅଛି, ଆଜି PYQ ଦରକାର? Tension ନେନି, MPC Questions ଅଛି । 😭😂",
  "PYQ ମିଳିଗଲା? ବାସ୍ ଭାଇ, ଏବେ ଗୋଟେ ଚା’ ଆମ ତରଫରୁ ନୁହେଁ… ତୁମ ତରଫରୁ । ☕😂",
  "Back ରୁ ବଞ୍ଚିବା ପାଇଁ PYQ ଦରକାର… ଆଉ website କୁ ଚଲାଇ ରଖିବା ପାଇଁ ଟିକେ support । 😌",
  "ପଢ଼ା ପରେ ହେବ, ପ୍ରଥମେ PYQ download କର । MPCian priorities । 😂",
  "₹20 ରେ କ’ଣ ହେବ? ଗୋଟେ roll ବି ପୂରା ହେବନି… କିନ୍ତୁ MPC Questions ର server bill ରେ contribution ହେଇଯିବ । 😭",
  "MPCian ହେଲେ ବୁଝିବ, exam ଆଗରୁ PYQ ମିଳିବା ମାନେ half tension ଗଲା । ❤️",
  "Question paper ଦେଖି ‘ଏଇଟା ତ class ରେ ପଢ଼ାଇଥିଲେ!’ କହିବା ପାଇଁ ଏଇ archive ତିଆରି ହୋଇଛି । 😂",
  "Semester ଭରି attendance manage ହେଲା, ଏବେ PYQ ବି manage ହେଇଯାଉ । 😭",
  "Internal ରେ ଯାହା ହେଲା ହେଲା… End Semester ପାଇଁ PYQ download କର ଭାଇ । 🫡",
  "‘ଭାଇ last year ର paper ଅଛି?’ - ଏଇ question କୁ retire କରିବା ପାଇଁ MPC Questions ତିଆରି ହୋଇଛି । 😂",
  "Senior କୁ ରାତି 11:47 PM ରେ ‘ଭାଇ PYQ ଅଛି?’ message କରିବା ଦରକାର ନାହିଁ । Archive ଅଛି । 😎",
  "WhatsApp group ରେ ‘PDF send କର ଭାଇ’ କହିବା ଦିନ ଶେଷ । 😭",
  "ଆଜି ତୁମକୁ କୌଣସି senior କୁ PYQ ମାଗିବାକୁ ନପଡ଼ୁ - ସେଥିପାଇଁ ଏଇ archive ତିଆରି କରୁଛୁ । ❤️",
  "MPC Questions ଯଦି ତୁମର ଗୋଟେ exam-night headache ବି କମାଇଛି, ତାହେଲେ ଗୋଟେ ଛୋଟ support ଯଥେଷ୍ଟ । ❤️",
  "Question paper ଗୁଡ଼ିକୁ ମାଗଣା ରଖ, archive ଟାକୁ ଜୀବନ୍ତ ରଖ । ❤️",
  "ଆଜି ତୁମର ₹10, କାଲି ତୁମ junior ର କାମରେ ଆସିପାରେ । ❤️",
  "ତୁମେ ଆଜି ଯେଉଁ PYQ ଖୋଜୁଛ, କାଲି ହୁଏତ ତୁମ junior ମଧ୍ୟ ସେଇଟା ଖୋଜିବ । ଏଇ archive ଟା ଚାଲି ରହୁ । ☕",
  "Zerox dukan wale bhaiya ko ₹200 khushi-khushi de aate ho, toh semester bachane wali website ko ek cutting chai bhi nahi? ☕",
  "Raat ke 2 baje PYQ dhoondne ka dard sirf ek MPCian samajh sakta hai! Back lagne se bache ho toh thoda karz juniors ke naam chukao! 😉",
  "1 plate Baripada roll se bhi kam me poore saal ka Cloudflare R2 server chalta hai!",
  "100% open-access, no paywalls, forever free for students. Bas server zinda rakhne me madad karo!",
];

const DEFAULT_SETTINGS: DonationSettings = {
  id: "primary",
  upi_id: "mpcquestions@upi",
  upi_name: "MPC Questions Archive",
  qr_image_url:
    "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/settings/upi-qr.png",
  preset_amounts: [30, 50, 100, 200, 500],
  headline: "Help Keep MPC Questions Running",
  tagline:
    "MPC Questions is an open-access, community-supported academic repository for college students across Odisha. Zero paywalls, 100% free access for all students.",
  dialogues: DEFAULT_DIALOGUES,
  is_active: true,
};

/**
 * Validates and sanitizes a UPI ID (e.g. mpcquestions@upi)
 */
export function validateUpiId(id: string): { valid: boolean; sanitized: string; error?: string } {
  const sanitized = id.trim().toLowerCase();
  const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

  if (!sanitized) {
    return { valid: false, sanitized: "", error: "UPI ID is required." };
  }

  if (!upiRegex.test(sanitized)) {
    return {
      valid: false,
      sanitized,
      error: "Invalid UPI ID format. Must be in the form username@bank (e.g. mpcquestions@upi).",
    };
  }

  return { valid: true, sanitized };
}

/**
 * Generates an authentic, standard NPCI-compliant UPI Payment URI
 * for dynamic QR generation and mobile deep-linking.
 *
 * NOTE: The '@' symbol in 'pa' MUST remain unencoded (pa=user@bank), as
 * percent-encoding it to '%40' causes major UPI apps (GPay, PhonePe, Paytm, BHIM)
 * to fail with "Invalid UPI ID" or "Bank Not Found".
 * Transaction notes ('tn') are sanitized to strictly alphanumeric and spaces (max 50 chars).
 */
export function generateUpiUri(params: {
  upiId: string;
  upiName?: string;
  amount?: number;
  note?: string;
}): string {
  const { upiId, upiName = "MPC Questions", amount, note = "Support MPC Questions Archive" } = params;
  const cleanUpi = upiId.trim();
  const cleanName = upiName.trim().replace(/[&?=#]/g, "");

  // pa MUST have literal @ symbol for universal scanner compatibility
  let uri = `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(cleanName)}&cu=INR`;

  if (typeof amount === "number" && !isNaN(amount) && amount > 0) {
    uri += `&am=${amount.toFixed(2)}`;
  } else if (typeof amount === "string" && !isNaN(parseFloat(amount))) {
    const parsed = parseFloat(amount);
    if (parsed > 0) uri += `&am=${parsed.toFixed(2)}`;
  }

  if (note) {
    // NPCI strict note validation: alphanumeric and spaces only, max 50 chars
    const sanitizedNote = note
      .trim()
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 50);

    if (sanitizedNote) {
      uri += `&tn=${encodeURIComponent(sanitizedNote)}`;
    }
  }

  return uri;
}

let cachedSettingsPromise: Promise<DonationSettings> | null = null;

/**
 * Fetches donation settings from Supabase (public read) with in-memory promise caching
 */
export async function getDonationSettings(forceRefresh = false): Promise<DonationSettings> {
  if (cachedSettingsPromise && !forceRefresh) {
    return cachedSettingsPromise;
  }

  cachedSettingsPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("donation_settings")
        .select("*")
        .eq("id", "primary")
        .single();

      if (!error && data) {
        return {
          ...DEFAULT_SETTINGS,
          ...data,
          preset_amounts: Array.isArray(data.preset_amounts)
            ? data.preset_amounts
            : DEFAULT_SETTINGS.preset_amounts,
          dialogues:
            Array.isArray(data.dialogues) && data.dialogues.length > 0
              ? data.dialogues
              : DEFAULT_SETTINGS.dialogues,
        };
      }
    } catch (err) {
      console.warn("[DonationService] Fallback to default donation settings:", err);
    }

    return DEFAULT_SETTINGS;
  })();

  return cachedSettingsPromise;
}

/**
 * Updates donation settings in Supabase (admin write protected)
 */
export async function updateDonationSettings(
  patch: Partial<Omit<DonationSettings, "id" | "updated_at">>
): Promise<DonationSettings> {
  // Invalidate cache
  cachedSettingsPromise = null;

  // Validate UPI ID if provided
  if (patch.upi_id) {
    const validation = validateUpiId(patch.upi_id);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    patch.upi_id = validation.sanitized;
  }

  const { data, error } = await supabase
    .from("donation_settings")
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "primary")
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to update donation settings.");
  }

  return data as DonationSettings;
}

/**
 * React hook that selects exactly ONE random student dialogue on initial mount.
 * Guaranteed to never cause layout pop-in by starting with a random selection from DEFAULT_DIALOGUES,
 * and seamlessly syncing if updated from Supabase.
 */
export function useRandomDonationDialogue(): { dialogue: string; loading: boolean } {
  const [dialogue, setDialogue] = useState<string>(() => {
    const idx = Math.floor(Math.random() * DEFAULT_DIALOGUES.length);
    return DEFAULT_DIALOGUES[idx];
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDonationSettings().then((settings) => {
      const list =
        settings?.dialogues && settings.dialogues.length > 0
          ? settings.dialogues
          : DEFAULT_DIALOGUES;
      const idx = Math.floor(Math.random() * list.length);
      setDialogue(list[idx]);
      setLoading(false);
    });
  }, []);

  return { dialogue, loading };
}

/**
 * Uploads a replacement static QR code directly to Cloudflare R2
 */
export async function uploadStaticQrToR2(file: File): Promise<string> {
  const workerUrl =
    (import.meta as any).env?.VITE_R2_WORKER_URL ||
    "https://mpc-r2-upload.subhankardas1534.workers.dev";
  const token =
    (import.meta as any).env?.VITE_R2_UPLOAD_TOKEN || "mpc-upload-2025-secure-token";

  const storageKey = `question-papers/settings/upi-qr-${Date.now()}.png`;

  const res = await fetch(`${workerUrl}/upload`, {
    method: "POST",
    headers: {
      "Content-Type": file.type || "image/png",
      "X-Paper-Id": "settings",
      "X-Storage-Key": storageKey,
      "X-Upload-Token": token,
    },
    body: file,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err?.error || "Failed to upload QR image to Cloudflare R2.");
  }

  const json = await res.json();
  return json.publicUrl;
}

export interface DonationConfirmation {
  id?: string;
  certificate_id: string;
  donor_name: string;
  donor_course?: string;
  amount: number;
  utr_number?: string;
  upi_id_paid_to: string;
  status?: string;
  created_at?: string;
  verified_at?: string;
}

/**
 * Generates an official unique Certificate ID (e.g. MPC-PATRON-2026-X82A)
 */
export function generateCertificateId(): string {
  const year = new Date().getFullYear();
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `MPC-PATRON-${year}-${randomPart}`;
}

/**
 * Submits a student donation confirmation record to Supabase
 */
export async function submitDonationConfirmation(
  payload: Omit<DonationConfirmation, "id" | "created_at" | "status">
): Promise<DonationConfirmation> {
  const cleanName = payload.donor_name.trim();
  if (!cleanName || cleanName.length < 2 || cleanName.length > 80) {
    throw new Error("Donor name must be between 2 and 80 characters.");
  }
  const numAmount = Number(payload.amount);
  if (isNaN(numAmount) || numAmount < 1 || numAmount > 50000) {
    throw new Error("Contribution amount must be between ₹1 and ₹50,000.");
  }
  const cleanUtr = (payload.utr_number || "").trim().slice(0, 30);
  const cleanCourse = (payload.donor_course || "").trim().slice(0, 80);
  const cleanUpi = payload.upi_id_paid_to.trim().slice(0, 80);

  const { error } = await supabase
    .from("donation_confirmations")
    .insert([
      {
        certificate_id: payload.certificate_id,
        donor_name: cleanName,
        donor_course: cleanCourse,
        amount: numAmount,
        utr_number: cleanUtr,
        upi_id_paid_to: cleanUpi,
        status: "submitted",
      },
    ]);

  if (error) {
    console.error("[DonationService] submit confirmation error:", error);
    throw new Error(error?.message || "Failed to record contribution.");
  }

  return {
    certificate_id: payload.certificate_id,
    donor_name: cleanName,
    donor_course: cleanCourse,
    amount: numAmount,
    utr_number: cleanUtr,
    upi_id_paid_to: cleanUpi,
    status: "submitted",
    created_at: new Date().toISOString(),
  };
}

/**
 * Fetches recent donation confirmations (for Admin view & supporters list)
 * Respects column-level security: only authenticated admin retrieves raw utr_number.
 */
export async function getRecentConfirmations(limit = 50): Promise<DonationConfirmation[]> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    
    // Authenticated admin queries full table; public queries the security-hardened public view
    const targetTable = session ? "donation_confirmations" : "public_donation_supporters";
    const selectCols = session
      ? "*"
      : "id, certificate_id, donor_name, donor_course, amount, status, created_at, verified_at";

    let query = supabase
      .from(targetTable)
      .select(selectCols);

    if (!session) {
      query = query.neq("status", "rejected");
    }

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.warn("[DonationService] fetch confirmations error:", error);
      return [];
    }

    return (data || []) as unknown as DonationConfirmation[];
  } catch (err) {
    console.warn("[DonationService] error getting confirmations:", err);
    return [];
  }
}

