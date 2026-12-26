// ---------------------------------------------------------------------------
// Lucky Diamond — Charts Section
// Clean, read-only spreadsheet-style chart displaying strictly the Past 30
// days of Lucky Diamond results with both 1st and 2nd prizes visible.
// ---------------------------------------------------------------------------
"use client";

import { useState, useEffect, useMemo, useId } from "react";
import type { DrawResult } from "@/lib/types";
import { DRAWS, fetchResultsRange, getTodayIST } from "@/lib/data";

type ChartsSectionProps = {
  todayResults?: DrawResult[];
  activeDate?: string;
};

type DayRow = {
  ymd: string;
  dmy: string;
  shortDate: string;
  isToday: boolean;
  slots: Record<string, DrawResult | undefined>;
};

const DRAW_HEADERS = [
  "11:10 AM",
  "12:10 PM",
  "01:10 PM",
  "06:10 PM",
  "07:10 PM",
  "08:10 PM",
];

function shiftYMD(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate()
  ).padStart(2, "0")}`;
}

function ymdToDMY(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}-${m}-${y}`;
}

function formatShortDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
  });
}

function listYMDs(from: string, to: string): string[] {
  const out: string[] = [];
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const end = Date.UTC(ty, tm - 1, td);
  for (let t = Date.UTC(fy, fm - 1, fd); t <= end && out.length < 30; t += 86400000) {
    const dt = new Date(t);
    out.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
        dt.getUTCDate()
      ).padStart(2, "0")}`
    );
  }
  return out;
}

export function ChartsSection({ todayResults = [] }: ChartsSectionProps) {
  const captionId = useId();
  const [mounted, setMounted] = useState(false);
  const [todayYMD, setTodayYMD] = useState("");
  const [results, setResults] = useState<DrawResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { ymd } = getTodayIST();
    setTodayYMD(ymd);
    setMounted(true);
  }, []);

  const fromYMD = todayYMD ? shiftYMD(todayYMD, -29) : "";
  const rangeLabel =
    fromYMD && todayYMD
      ? `${formatShortDate(fromYMD)} – ${formatShortDate(todayYMD)} ${todayYMD.slice(0, 4)}`
      : "";

  useEffect(() => {
    if (!mounted || !fromYMD || !todayYMD) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetchResultsRange(fromYMD, todayYMD, {
          includeToday: true,
          includeEmpty: true,
          order: "desc",
        });
        if (active) {
          setResults(res.results || []);
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [mounted, fromYMD, todayYMD]);

  // Index results by YYYY-MM-DD -> drawId, with live todayResults overlaid
  const byDateDraw = useMemo(() => {
    const map: Record<string, Record<string, DrawResult>> = {};
    for (const r of results) {
      const key = r.isoDate || (r.date ? r.date.split("-").reverse().join("-") : "");
      if (!key) continue;
      if (!map[key]) map[key] = {};
      map[key][r.drawId] = r;
    }
    for (const r of todayResults) {
      const key = r.isoDate || (r.date ? r.date.split("-").reverse().join("-") : "");
      if (!key) continue;
      if (!map[key]) map[key] = {};
      if (r.status === "published" || !map[key][r.drawId]) {
        map[key][r.drawId] = r;
      }
    }
    return map;
  }, [results, todayResults]);

  const rows: DayRow[] = useMemo(() => {
    if (!fromYMD || !todayYMD) return [];
    return listYMDs(fromYMD, todayYMD)
      .reverse()
      .map((ymd) => ({
        ymd,
        dmy: ymdToDMY(ymd),
        shortDate: formatShortDate(ymd),
        isToday: ymd === todayYMD,
        slots: byDateDraw[ymd] || {},
      }));
  }, [fromYMD, todayYMD, byDateDraw]);

  return (
    <section className="py-[32px] max-sm:py-6">
      <div className="mb-4">
        <span className="text-2xs font-bold text-cyan-400 tracking-[.18em] uppercase">
          PAST 30 DAYS
        </span>
        <h2 className="font-heading font-black text-3xl sm:text-4xl text-white mt-1">
          Lucky Diamond Chart
        </h2>
      </div>

      {/* Read-only static spreadsheet-style chart replica */}
      <div className="bg-white text-[#0f172a] border border-[#94a3b8] shadow-[0_14px_40px_rgba(0,0,0,0.45)] overflow-hidden select-none">
        {/* Title bar */}
        <div className="bg-[#e5e7eb] border-b border-[#94a3b8] px-3 py-2 text-center">
          <h3
            id={captionId}
            className="font-bold text-[15px] sm:text-[17px] text-[#111827] tracking-wide"
          >
            Lucky Diamond Chart
          </h3>
        </div>

        {/* Sub-bar: Past 30 Days date range + compact prize legend */}
        <div className="bg-[#f3f4f6] border-b border-[#94a3b8] px-3 py-1.5 flex items-center justify-between gap-2 flex-wrap text-[11px] text-[#374151]">
          <span className="font-semibold">
            Past 30 Days{rangeLabel ? `: ${rangeLabel}` : ""}
          </span>
          <div className="flex items-center gap-3 font-medium">
            <span className="inline-flex items-center gap-1">
              <span className="font-bold text-[#0f172a]">1st</span>
              <span className="text-[#6b7280]">(₹10,000)</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="font-bold text-[#166534]">2nd</span>
              <span className="text-[#6b7280]">(₹1,000)</span>
            </span>
          </div>
        </div>

        {/* Scrollable read-only table wrapper */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="overflow-x-auto max-h-[75vh] overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#217346]"
        >
          <table className="w-full border-separate border-spacing-0 text-center bg-white pointer-events-none">
            <thead className="sticky top-0 z-20">
              <tr className="excel-print-exact">
                <th
                  scope="col"
                  className="sticky left-0 z-30 bg-[#217346] text-white font-bold text-[11px] sm:text-[12px] tracking-wide border-r border-b border-[#14532d] py-2 px-2 min-w-[78px] sm:min-w-[92px] whitespace-nowrap"
                >
                  Date
                </th>
                {DRAWS.map((draw, i) => (
                  <th
                    key={draw.id}
                    scope="col"
                    className="bg-[#217346] text-white font-bold text-[11px] sm:text-[12px] tracking-wide border-r last:border-r-0 border-b border-[#14532d] py-2 px-1.5 min-w-[62px] sm:min-w-[78px] whitespace-nowrap"
                  >
                    {DRAW_HEADERS[i]}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading && rows.length === 0 ? (
                Array.from({ length: 12 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`}>
                    <td className="sticky left-0 z-10 bg-white border-r border-b border-[#cbd5e1] py-2 px-2">
                      <div className="h-3.5 w-12 mx-auto bg-slate-200 rounded animate-pulse" />
                    </td>
                    {DRAWS.map((draw) => (
                      <td
                        key={draw.id}
                        className="border-r last:border-r-0 border-b border-[#cbd5e1] py-2 px-1.5"
                      >
                        <div className="h-3.5 w-9 mx-auto bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                rows.map((row, rIdx) => {
                  const rowBg = row.isToday
                    ? "bg-[#e8f5ee]"
                    : rIdx % 2 === 1
                    ? "bg-[#f8fafc]"
                    : "bg-white";

                  return (
                    <tr key={row.ymd} className={rowBg}>
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 border-r border-b border-[#b8c4d0] py-1.5 px-2 font-mono tabular-nums text-[11px] sm:text-[12px] font-bold text-[#111827] whitespace-nowrap ${rowBg}`}
                      >
                        {row.shortDate}
                      </th>

                      {DRAWS.map((draw) => {
                        const res = row.slots[draw.id];
                        const p1 = res?.prizes[0]?.number ?? null;
                        const p2 =
                          res?.prizes[1]?.number ??
                          (p1 && p1.length >= 2 ? p1.slice(-2) : null);

                        return (
                          <td
                            key={draw.id}
                            className="border-r last:border-r-0 border-b border-[#b8c4d0] py-1 px-1.5 align-middle"
                          >
                            {p1 ? (
                              <div className="flex flex-col items-center justify-center leading-[1.15]">
                                <span className="font-mono tabular-nums font-bold text-[12.5px] sm:text-[13.5px] tracking-[0.05em] text-[#0f172a]">
                                  {p1}
                                </span>
                                <span className="font-mono tabular-nums font-semibold text-[10px] sm:text-[11px] tracking-[0.06em] text-[#166534]">
                                  {p2 ?? "—"}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-300 text-[12px] font-mono">
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
