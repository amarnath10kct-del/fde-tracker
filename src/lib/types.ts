export type PlanMonth = { month: number; dates: string; focus: string; outcome: string };
export type PlanWeek = { week: number; month: number; focus: string; goal: string; proof: string };
export type PlanDay = { day: number; week: number; task: string; is_review: boolean };

export type DayLog = {
  day: number;
  done: boolean;
  hours: number;
  note: string;
  proof_url: string;
  verified: boolean; // a GitHub commit was found for this day
  commits: number;
};
export type Settings = { github_repo: string; leetcode_username: string };
export type WeekLog = { week: number; done: boolean; proof_url: string };

export type DayLogMap = Record<number, DayLog>;
export type WeekLogMap = Record<number, WeekLog>;

export type Tab = 'today' | 'catchup' | 'plan' | 'leetcode' | 'weeks' | 'stats';
