import { describe, expect, it } from "vitest";
import { periodDateRange, shiftPeriodAnchor, todayManila } from "@/lib/dates";

describe("periodDateRange", () => {
  it("returns the selected day as a one-day range", () => {
    expect(periodDateRange("day", "2026-11-12")).toEqual({
      from: "2026-11-12",
      to: "2026-11-12",
    });
  });

  it("uses Monday through Sunday for week ranges across month boundaries", () => {
    expect(periodDateRange("week", "2026-11-01")).toEqual({
      from: "2026-10-26",
      to: "2026-11-01",
    });
    expect(periodDateRange("week", "2026-11-02")).toEqual({
      from: "2026-11-02",
      to: "2026-11-08",
    });
  });

  it("returns full calendar months including leap February", () => {
    expect(periodDateRange("month", "2028-02-10")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(periodDateRange("month", "2026-11-30")).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("returns the full calendar year", () => {
    expect(periodDateRange("year", "2028-06-15")).toEqual({
      from: "2028-01-01",
      to: "2028-12-31",
    });
  });

  it("assigns 23:59 and 00:00 month-end instants to the correct Manila dates", () => {
    expect(todayManila(new Date("2026-10-31T15:59:00.000Z"))).toBe("2026-10-31");
    expect(todayManila(new Date("2026-10-31T16:00:00.000Z"))).toBe("2026-11-01");
    expect(periodDateRange("month", todayManila(new Date("2026-10-31T15:59:00.000Z")))).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(periodDateRange("month", todayManila(new Date("2026-10-31T16:00:00.000Z")))).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("preserves the Monday week boundary at 23:59 Sunday and 00:00 Monday in Manila", () => {
    const sunday = todayManila(new Date("2026-11-01T15:59:00.000Z"));
    const monday = todayManila(new Date("2026-11-01T16:00:00.000Z"));
    expect(sunday).toBe("2026-11-01");
    expect(monday).toBe("2026-11-02");
    expect(periodDateRange("week", sunday)).toEqual({
      from: "2026-10-26",
      to: "2026-11-01",
    });
    expect(periodDateRange("week", monday)).toEqual({
      from: "2026-11-02",
      to: "2026-11-08",
    });
  });

  it("assigns the 23:59 and 00:00 year boundary to the correct Manila year", () => {
    expect(todayManila(new Date("2026-12-31T15:59:00.000Z"))).toBe("2026-12-31");
    expect(todayManila(new Date("2026-12-31T16:00:00.000Z"))).toBe("2027-01-01");
    expect(periodDateRange("year", todayManila(new Date("2026-12-31T15:59:00.000Z")))).toEqual({
      from: "2026-01-01",
      to: "2026-12-31",
    });
    expect(periodDateRange("year", todayManila(new Date("2026-12-31T16:00:00.000Z")))).toEqual({
      from: "2027-01-01",
      to: "2027-12-31",
    });
  });

  it.each(["2026-02-30", "2026-13-01", "not-a-date"])("rejects invalid anchor %s", (anchor) => {
    expect(() => periodDateRange("week", anchor)).toThrow("valid date");
  });
  it("navigates day and week periods across calendar boundaries", () => {
    expect(shiftPeriodAnchor("day", "2026-01-01", -1)).toBe("2025-12-31");
    expect(shiftPeriodAnchor("week", "2026-11-01", 1)).toBe("2026-11-08");
    expect(shiftPeriodAnchor("week", "2026-11-02", -1)).toBe("2026-10-26");
  });

  it("navigates month and year periods using calendar starts", () => {
    expect(shiftPeriodAnchor("month", "2026-11-30", 1)).toBe("2026-12-01");
    expect(shiftPeriodAnchor("month", "2028-02-29", 1)).toBe("2028-03-01");
    expect(shiftPeriodAnchor("year", "2026-12-31", 1)).toBe("2027-01-01");
  });
});
