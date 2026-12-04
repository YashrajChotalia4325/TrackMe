import { addDays, dayOfWeek, type ISODate } from "@/lib/time";
import type { CategoryKeyT } from "./constants";

export type QuickAdd = { title: string; date: ISODate; startMinute: number | null; durationMin: number; categoryKey: CategoryKeyT };

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const TAGS: Record<string, CategoryKeyT> = {
  study: "ACADEMICS", acad: "ACADEMICS", college: "ACADEMICS", career: "CAREER", job: "CAREER", ai: "AI", mba: "MBA",
  gym: "FITNESS", fit: "FITNESS", fitness: "FITNESS", creative: "CREATIVITY", personal: "PERSONAL", finance: "FINANCE", money: "FINANCE",
};

/**
 * Rule-based parser for one-line messages like "call dad tomorrow 5pm 30m #personal".
 * shortcut: English only, no "next week"/dates like "12 dec"; upgrade to an LLM fallback if the misses pile up.
 */
export function parseQuickAdd(text: string, today: ISODate): QuickAdd {
  let rest = ` ${text.trim()} `;
  const take = (re: RegExp) => {
    const m = rest.match(re);
    if (m) rest = rest.replace(re, " ");
    return m;
  };

  let categoryKey: CategoryKeyT = "PERSONAL";
  const tag = take(/\s[#!](\w+)(?=\s)/);
  if (tag) categoryKey = TAGS[tag[1].toLowerCase()] ?? categoryKey;

  let durationMin = 30;
  const hours = take(/\s(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)(?=\s)/i);
  const mins = take(/\s(\d+)\s*(?:m|min|mins|minutes?)(?=\s)/i);
  if (hours) durationMin = Math.round(parseFloat(hours[1]) * 60);
  else if (mins) durationMin = parseInt(mins[1], 10);
  durationMin = Math.min(Math.max(durationMin, 5), 12 * 60);

  let startMinute: number | null = null;
  const t = take(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i) ?? take(/\s(?:at\s+)?(\d{1,2}):(\d{2})()(?=\s)/i);
  if (t) {
    let h = parseInt(t[1], 10);
    const ap = t[3]?.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    const min = t[2] ? parseInt(t[2], 10) : 0;
    if (h < 24 && min < 60) startMinute = h * 60 + min;
  }

  let date = today;
  if (take(/\s(?:tomorrow|tmr|tmrw)(?=\s)/i)) date = addDays(today, 1);
  else {
    take(/\stoday(?=\s)/i);
    const d = take(/\s(?:on\s+)?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*(?=\s)/i);
    if (d) date = addDays(today, (DAYS.indexOf(d[1].slice(0, 3).toLowerCase()) - dayOfWeek(today) + 7) % 7);
  }

  const title = rest.replace(/\s+/g, " ").trim() || text.trim();
  return { title: title.charAt(0).toUpperCase() + title.slice(1), date, startMinute, durationMin, categoryKey };
}
