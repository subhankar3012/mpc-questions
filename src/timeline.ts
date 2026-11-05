export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const TOTAL_FRAMES = 1050; // 35.000s exactly

export const msToFrame = (ms: number): number => Math.round((ms * FPS) / 1000);

export const SCENE_BOUNDARIES = {
  scene1Hook: { startMs: 0, endMs: 3000, startFrame: 0, endFrame: 90 },
  scene2Problem: { startMs: 3000, endMs: 7000, startFrame: 90, endFrame: 210 },
  scene3Brand: { startMs: 7000, endMs: 11000, startFrame: 210, endFrame: 330 },
  scene4Product: { startMs: 11000, endMs: 22000, startFrame: 330, endFrame: 660 },
  scene5Value: { startMs: 22000, endMs: 28000, startFrame: 660, endFrame: 840 },
  scene6Final: { startMs: 28000, endMs: 35000, startFrame: 840, endFrame: 1050 },
} as const;

export interface EventRegistryItem {
  id: string;
  ms: number;
  frame: number;
  type: "sfx" | "interaction" | "cue";
  visual: string;
  sfxFile: string;
  gainDb: number;
  playbackRate?: number;
}

export const EVENT_REGISTRY: EventRegistryItem[] = [
  // Scene 1: Hook (0-3000 ms)
  { id: "s1_drone", ms: 0, frame: 0, type: "sfx", visual: "Hook dark bg starts", sfxFile: "audio/sfx_drone.wav", gainDb: -26 },
  { id: "s1_cards_whoosh", ms: 400, frame: 12, type: "sfx", visual: "5 PaperCards fly in from depth", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },
  { id: "s1_cards_flutter", ms: 800, frame: 24, type: "sfx", visual: "Paper flutter ambient bed", sfxFile: "audio/sfx_flutter.wav", gainDb: -18 },
  { id: "s1_word_still", ms: 1200, frame: 36, type: "interaction", visual: "STILL reveals", sfxFile: "audio/sfx_tick.wav", gainDb: -22 },
  { id: "s1_word_searching", ms: 1400, frame: 42, type: "interaction", visual: "SEARCHING FOR reveals", sfxFile: "audio/sfx_tick.wav", gainDb: -22 },
  { id: "s1_word_papers", ms: 1700, frame: 51, type: "interaction", visual: "QUESTION PAPERS? reveals", sfxFile: "audio/sfx_tick.wav", gainDb: -22 },
  { id: "s1_impact", ms: 1900, frame: 57, type: "sfx", visual: "CameraShake + white flash", sfxFile: "audio/sfx_hit_low.wav", gainDb: -12 },
  { id: "s1_whip", ms: 3000, frame: 90, type: "sfx", visual: "Whip cut to problem scene", sfxFile: "audio/sfx_whip.wav", gainDb: -16 },

  // Scene 2: Problem (3000-7000 ms)
  { id: "s2_shuffle_bed", ms: 3000, frame: 90, type: "sfx", visual: "Messy files phone scroll", sfxFile: "audio/sfx_paper_shuffle.wav", gainDb: -26 },
  { id: "s2_ping_1", ms: 3600, frame: 108, type: "sfx", visual: "TOO MANY FILES alert", sfxFile: "audio/sfx_ping.wav", gainDb: -26, playbackRate: 0.9 },
  { id: "s2_ping_2", ms: 4300, frame: 129, type: "sfx", visual: "Search bar typing failure shake", sfxFile: "audio/sfx_ping.wav", gainDb: -26, playbackRate: 1.0 },
  { id: "s2_ping_3", ms: 5100, frame: 153, type: "sfx", visual: "Cascade phones notification badges", sfxFile: "audio/sfx_ping.wav", gainDb: -26, playbackRate: 1.1 },
  { id: "s2_reverse_swell", ms: 6400, frame: 192, type: "sfx", visual: "Tension dip into drop", sfxFile: "audio/sfx_reverse_swell.wav", gainDb: -16 },

  // Scene 3: Brand Reveal & Site Assembly (7000-11000 ms)
  { id: "s3_drop", ms: 7000, frame: 210, type: "sfx", visual: "Beat drop + 2-frame flash", sfxFile: "audio/sfx_strong_hit.wav", gainDb: -8 },
  { id: "s3_logo_pop", ms: 7100, frame: 213, type: "sfx", visual: "Logo bounce spring", sfxFile: "audio/sfx_pop.wav", gainDb: -14 },
  { id: "s3_assembly_whoosh", ms: 8800, frame: 264, type: "sfx", visual: "M1 Exploded Assembly begins", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },

  // Scene 4: Product (11000-22000 ms)
  // Shot 1 Browse
  { id: "s4_click_courses_nav", ms: 12200, frame: 366, type: "interaction", visual: "Tap Courses in header nav", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
  { id: "s4_page_turn_courses", ms: 12300, frame: 369, type: "sfx", visual: "M2 Page turn to CoursesPage", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },
  { id: "s4_click_sem2_chip", ms: 14800, frame: 444, type: "interaction", visual: "Press Sem 2 chip in MCA card", sfxFile: "audio/sfx_click.wav", gainDb: -20 },

  // Shot 2 Discover
  { id: "s4_page_rise_qbank", ms: 15000, frame: 450, type: "sfx", visual: "Courses falls, Qbank rises", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },
  { id: "s4_click_semester_open", ms: 15900, frame: 477, type: "interaction", visual: "Press SEMESTER select dropdown", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
  { id: "s4_click_semester_pick", ms: 16100, frame: 483, type: "interaction", visual: "Pick Semester 2 from dropdown", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
  { id: "s4_click_apply_filters", ms: 16500, frame: 495, type: "interaction", visual: "Press Apply Filters button", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
  { id: "s4_row_tick_1", ms: 16700, frame: 501, type: "interaction", visual: "M3 Row 1 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },
  { id: "s4_row_tick_2", ms: 16800, frame: 504, type: "interaction", visual: "M3 Row 2 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },
  { id: "s4_row_tick_3", ms: 16900, frame: 507, type: "interaction", visual: "M3 Row 3 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },
  { id: "s4_row_tick_4", ms: 17000, frame: 510, type: "interaction", visual: "M3 Row 4 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },
  { id: "s4_row_tick_5", ms: 17100, frame: 513, type: "interaction", visual: "M3 Row 5 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },
  { id: "s4_row_tick_6", ms: 17200, frame: 516, type: "interaction", visual: "M3 Row 6 flips up", sfxFile: "audio/sfx_row_tick.wav", gainDb: -26 },

  // Shot 3 Access
  { id: "s4_click_view_paper", ms: 18800, frame: 564, type: "interaction", visual: "Press VIEW button on first row", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
  { id: "s4_viewer_rise", ms: 19200, frame: 576, type: "sfx", visual: "PaperViewer rises in 3D", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },

  // Scene 5: Value (22000-28000 ms)
  { id: "s5_whoosh_transition", ms: 22000, frame: 660, type: "sfx", visual: "Scene 5 transition whoosh", sfxFile: "audio/sfx_page_whoosh.wav", gainDb: -18 },
  { id: "s5_pop_benefit1", ms: 22100, frame: 663, type: "sfx", visual: "FIND PAPERS MORE EASILY pop", sfxFile: "audio/sfx_benefit_pop1.wav", gainDb: -16, playbackRate: 0.95 },
  { id: "s5_pop_benefit2", ms: 24100, frame: 723, type: "sfx", visual: "BROWSE BY COURSE pop", sfxFile: "audio/sfx_benefit_pop2.wav", gainDb: -16, playbackRate: 1.0 },
  { id: "s5_pop_benefit3", ms: 26100, frame: 783, type: "sfx", visual: "PREPARE WITH PAST PAPERS pop", sfxFile: "audio/sfx_benefit_pop3.wav", gainDb: -16, playbackRate: 1.05 },
  { id: "s5_chime_check", ms: 27300, frame: 819, type: "sfx", visual: "Green checkmark drawn & pop", sfxFile: "audio/sfx_shimmer.wav", gainDb: -18 },

  // Scene 6: Final (28000-35000 ms)
  { id: "s6_hit_big", ms: 28000, frame: 840, type: "sfx", visual: "Final beat hit + navy flash", sfxFile: "audio/sfx_strong_hit.wav", gainDb: -6 },
  { id: "s6_cta_pop", ms: 31400, frame: 942, type: "sfx", visual: "CTA button spring pop", sfxFile: "audio/sfx_cta_pop.wav", gainDb: -16 },
  { id: "s6_click_cta", ms: 32000, frame: 960, type: "interaction", visual: "Tap dot clicks CTA button", sfxFile: "audio/sfx_click.wav", gainDb: -20 },
];

export interface VoiceoverCue {
  id: string;
  file: string;
  startMs: number;
  endMs: number;
  startFrame: number;
  durationFrames: number;
  text: string;
}

export const VO_CUES: VoiceoverCue[] = [
  { id: "VO1", file: "audio/vo01.mp3", startMs: 3200, endMs: 6300, startFrame: 96, durationFrames: 93, text: "Finding previous-year question papers shouldn't be this difficult." },
  { id: "VO2", file: "audio/vo02.mp3", startMs: 7300, endMs: 10600, startFrame: 219, durationFrames: 99, text: "Meet MPC Questions, the question-paper archive for MPC Autonomous College." },
  { id: "VO3", file: "audio/vo03.mp3", startMs: 11200, endMs: 12400, startFrame: 336, durationFrames: 36, text: "Browse your course." },
  { id: "VO4", file: "audio/vo04.mp3", startMs: 15200, endMs: 16600, startFrame: 456, durationFrames: 42, text: "Discover past papers." },
  { id: "VO5", file: "audio/vo05.mp3", startMs: 18300, endMs: 19900, startFrame: 549, durationFrames: 48, text: "Your study resource, organized." },
  { id: "VO6", file: "audio/vo06.mp3", startMs: 22100, endMs: 23600, startFrame: 663, durationFrames: 45, text: "Find papers more easily." },
  { id: "VO7", file: "audio/vo07.mp3", startMs: 24100, endMs: 25300, startFrame: 723, durationFrames: 36, text: "Browse by course." },
  { id: "VO8", file: "audio/vo08.mp3", startMs: 26100, endMs: 27800, startFrame: 783, durationFrames: 51, text: "Prepare with past papers." },
  { id: "VO9", file: "audio/vo09.mp3", startMs: 28500, endMs: 30200, startFrame: 855, durationFrames: 51, text: "Your next step starts here." },
  { id: "VO10", file: "audio/vo10.mp3", startMs: 30500, endMs: 32000, startFrame: 915, durationFrames: 45, text: "mpcquestions dot com." },
];
