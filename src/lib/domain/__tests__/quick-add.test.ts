import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "../quick-add";

const FRI = "2026-12-04";

describe("parseQuickAdd", () => {
  it("keeps plain text as today's 30-minute personal task", () => {
    expect(parseQuickAdd("buy milk", FRI)).toEqual({ title: "Buy milk", date: FRI, startMinute: null, durationMin: 30, categoryKey: "PERSONAL" });
  });
  it("reads tomorrow, 12-hour time and duration", () => {
    expect(parseQuickAdd("Call dad tomorrow 5pm 45m", FRI)).toMatchObject({ title: "Call dad", date: "2026-12-05", startMinute: 17 * 60, durationMin: 45 });
  });
  it("reads weekday, 24-hour time, hours and category tag", () => {
    expect(parseQuickAdd("gym mon at 07:30 1.5h #fitness", FRI)).toMatchObject({ title: "Gym", date: "2026-12-07", startMinute: 450, durationMin: 90, categoryKey: "FITNESS" });
  });
  it("treats the same weekday as today and handles 12am/12pm", () => {
    expect(parseQuickAdd("standup fri 12pm", FRI)).toMatchObject({ date: FRI, startMinute: 720 });
    expect(parseQuickAdd("backup 12am", FRI).startMinute).toBe(0);
  });
  it("falls back to the raw text when nothing is left", () => {
    expect(parseQuickAdd("tomorrow", FRI).title).toBe("Tomorrow");
  });
});
