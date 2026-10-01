export interface SocialPlatform {
  name: string;
  url: string;
  icon: "github" | "instagram" | "linkedin" | "youtube" | "twitter";
  ariaLabel: string;
}

/**
 * Official social media configuration for MPC Questions.
 * Per project instructions: Only genuine, verified profile URLs are rendered.
 * No usernames or fake URLs are invented.
 */
export const SOCIAL_LINKS: SocialPlatform[] = [
  // Populate when user provides their actual profiles
];
