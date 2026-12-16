import { DEFAULT_PUBLIC_COLLEGE_SLUG } from "@/config/routes";
import type { College } from "@/types";

const MPC_CANONICAL_COLLEGE: College = {
  id: "mpc",
  name: "Maharaja Purna Chandra (Autonomous) College",
  shortName: "MPC Autonomous College",
  code: "MPC",
  slug: DEFAULT_PUBLIC_COLLEGE_SLUG,
  description: "Baripada, Mayurbhanj, Odisha",
  location: "Baripada, Mayurbhanj, Odisha",
  city: "Baripada",
  district: "Mayurbhanj",
  state: "Odisha",
  logoUrl: null,
  bannerUrl: null,
  website: "https://mpcautocollege.org.in",
  isActive: true,
};

export const getColleges = async (): Promise<College[]> => [MPC_CANONICAL_COLLEGE];
export const getActiveColleges = getColleges;
export const getCollege = async (_idOrSlug?: string): Promise<College> => MPC_CANONICAL_COLLEGE;
