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
  {
    name: "Instagram",
    url: "https://www.instagram.com/mpcquestions?srtk=MXB2dGVpZmMxdDZzcA==",
    icon: "instagram",
    ariaLabel: "Follow MPC Questions on Instagram",
  },
];
