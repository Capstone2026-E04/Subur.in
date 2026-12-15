"use client";

import { useEffect, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  MdOutlineTimeline,
  MdRefresh,
  MdOutlineSpa,
  MdOutlineWaterDrop,
  MdCompare,
} from "react-icons/md";
import { fetchSensorHistory } from "@/services/deviceService";
import type { SensorHistoryItem } from "@/types/device";
import { useSensorRealtime } from "@/hooks/useSensorRealtime";
import { Card, CardHeader } from "@/components/ui/card";
import { moistureDisplayValue } from "./sensorStatus";

interface SensorHistoryChartProps {
  deviceId: string;
  token: string;
  simple?: boolean;
}

type ChartViewMode = "both" | "ph" | "moisture";

const formatTick = (v: number) => String(Number(v.toFixed(2)));

function formatChartTime(dateStr: string, withDate = false): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString("id-ID", {
      ...(withDate && { day: "2-digit", month: "short" }),
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

interface TooltipPayloadItem {
  name: string;
  stroke: string;
  value: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-black/8 bg-white/95 p-3.5 shadow-xl backdrop-blur-sm">
        <p className="mb-1.5 text-xs font-bold text-neutral-500">{label}</p>
        <div className="space-y-1">
          {payload.map((p) => (
            <div key={p.name} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: p.stroke }}
              />
              <span className="text-xs font-semibold text-neutral-600">
                {p.name}:
              </span>
              <span className="text-xs font-bold text-neutral-800">
                {p.value.toFixed(p.name === "pH" ? 1 : 0)}
                {p.name === "pH" ? "" : "%"}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

export default function SensorHistoryChart({
  deviceId,
  token,
  simple = false,
}: SensorHistoryChartProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [history, setHistory] = useState<SensorHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [limit, setLimit] = useState(simple ? 15 : 20);
  const [viewMode, setViewMode] = useState<ChartViewMode>("both");
  const [error, setError] = useState<string | null>(null);
  // datetime-local value (waktu lokal), "" = tidak dibatasi
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const hasRange = from !== "" || to !== "";
  const invalidRange = from !== "" && to !== "" && from > to;

  const { ph, moisture, moistureType, lastUpdated } = useSensorRealtime(
    deviceId,
    token,
  );

  useEffect(() => {
    // data realtime hanya ditambahkan saat tidak memakai rentang waktu
    if (!hasRange && ph !== null && moisture !== null && lastUpdated) {
      setHistory((prev) => {
        if (prev.some((item) => item.timestamp === lastUpdated)) {
          return prev;
        }
        const newItem: SensorHistoryItem = {
          id: Date.now(),
          deviceId,
          ph,
          moisture,
          moistureType,
          timestamp: lastUpdated,
        };
        const updated = [...prev, newItem].sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );
        return updated.slice(-limit);
      });
    }
  }, [ph, moisture, moistureType, lastUpdated, deviceId, limit, hasRange]);

  const loadHistory = useCallback(async () => {
    if (!token || !deviceId || invalidRange) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSensorHistory(token, deviceId, limit, undefined, {
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
      });
      const sorted = [...data].sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );
      setHistory(sorted);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat riwayat sensor.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [token, deviceId, limit, from, to, invalidRange]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const formattedData = history.map((item) => ({
    ...item,
    moisture: moistureDisplayValue(item.moisture, item.moistureType),
    timeLabel: formatChartTime(item.timestamp, hasRange),
  }));

  if (!isMounted) {
    return (
      <Card className="h-96 items-center justify-center">
        <p className="text-sm text-neutral-400">Menyiapkan grafik...</p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-muted/60 shrink-0 flex-wrap gap-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary/10 flex h-9 w-9 items-center justify-center rounded-xl">
            <MdOutlineTimeline size={20} className="text-primary" />
          </div>
          <div>
            <h3 className="text-primary text-sm leading-tight font-bold">
              Tren Grafik Sensor
            </h3>
            <p className="text-xs font-medium text-neutral-400">
              Riwayat pengukuran berkala waktu ke waktu
            </p>
          </div>
        </div>

        {!simple && (
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-black/5 bg-neutral-100 p-0.5 text-xs font-semibold">
              {[
                { id: "both", label: "Semua", Icon: MdCompare },
                { id: "ph", label: "pH", Icon: MdOutlineSpa },
                {
                  id: "moisture",
                  label: "Kelembapan",
                  Icon: MdOutlineWaterDrop,
                },
              ].map((m) => {
                const Icon = m.Icon;
                const isActive = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id as ChartViewMode)}
                    className={`flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 transition ${
                      isActive
                        ? "text-primary bg-white shadow-sm"
                        : "text-neutral-500 hover:text-neutral-700"
                    }`}
                  >
                    <Icon size={13} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <select
              id="chart-limit-select"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              disabled={hasRange}
              className="focus:ring-primary cursor-pointer rounded-xl border border-black/10 bg-white px-2 py-1.5 text-xs font-semibold text-neutral-600 shadow-sm focus:ring-1 focus:outline-none disabled:opacity-50"
            >
              <option value={10}>10 data</option>
              <option value={20}>20 data</option>
              <option value={30}>30 data</option>
              <option value={50}>50 data</option>
            </select>

            {[
              { id: "chart-from", label: "Dari", value: from, set: setFrom },
              { id: "chart-to", label: "Sampai", value: to, set: setTo },
            ].map((f) => (
              <label
                key={f.id}
                htmlFor={f.id}
                className="flex items-center gap-1 text-xs font-semibold text-neutral-500"
              >
                {f.label}
                <input
                  id={f.id}
                  type="datetime-local"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="focus:ring-primary rounded-xl border border-black/10 bg-white px-2 py-1.5 text-xs font-semibold text-neutral-600 shadow-sm focus:ring-1 focus:outline-none"
                />
              </label>
            ))}
            {hasRange && (
              <button
                type="button"
                onClick={() => {
                  setFrom("");
                  setTo("");
                }}
                className="text-primary cursor-pointer text-xs font-bold hover:underline"
              >
                Reset
              </button>
            )}
            {invalidRange && (
              <span className="text-xs font-semibold text-rose-600">
                &quot;Dari&quot; harus sebelum &quot;Sampai&quot;
              </span>
            )}

            <button
              id="refresh-chart-btn"
              onClick={loadHistory}
              disabled={isLoading}
              className="hover:text-primary flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-black/8 bg-white text-neutral-500 shadow-sm transition hover:bg-neutral-50 disabled:opacity-50"
              aria-label="Segarkan riwayat sensor"
            >
              <MdRefresh
                size={16}
                className={isLoading ? "animate-spin" : ""}
              />
            </button>
          </div>
        )}
      </CardHeader>

      <div
        className={`flex-1 p-5 ${simple ? "min-h-[220px]" : "min-h-[320px]"} relative`}
      >
        {isLoading && history.length === 0 ? (
          <div className="absolute inset-0 z-10 flex animate-pulse items-center justify-center bg-white/70">
            <p className="text-sm font-semibold text-neutral-500">
              Memuat riwayat...
            </p>
          </div>
        ) : error ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold text-rose-600">⚠ {error}</p>
            <button
              onClick={loadHistory}
              className="text-primary mt-3 text-xs font-bold hover:underline"
            >
              Coba Lagi
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold text-neutral-400">
              Belum ada riwayat data tercatat untuk perangkat ini.
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-neutral-400">
              Data sensor akan tersimpan ke riwayat secara otomatis setelah
              perangkat ESP32 Anda mulai mengirimkan data sensor berkala.
            </p>
          </div>
        ) : null}

        {history.length > 0 && (
          <div className={simple ? "h-[180px] w-full" : "h-[300px] w-full"}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={formattedData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="timeLabel"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                />

                {viewMode === "ph" || viewMode === "both" ? (
                  <YAxis
                    yAxisId="ph-axis"
                    domain={["auto", "auto"]}
                    tickFormatter={formatTick}
                    stroke="#94a3b8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    dx={-10}
                  />
                ) : null}

                {viewMode === "moisture" ? (
                  <YAxis
                    yAxisId="moisture-axis"
                    domain={["auto", "auto"]}
                    tickFormatter={formatTick}
                    stroke="#94a3b8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    dx={-10}
                  />
                ) : viewMode === "both" ? (
                  <YAxis
                    yAxisId="moisture-axis"
                    orientation="right"
                    domain={["auto", "auto"]}
                    tickFormatter={formatTick}
                    stroke="#94a3b8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    dx={10}
                  />
                ) : null}

                <Tooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="top"
                  height={36}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "#475569",
                  }}
                />

                {(viewMode === "ph" || viewMode === "both") && (
                  <Line
                    yAxisId="ph-axis"
                    type="monotone"
                    dataKey="ph"
                    name="pH"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                )}

                {(viewMode === "moisture" || viewMode === "both") && (
                  <Line
                    yAxisId="moisture-axis"
                    type="monotone"
                    dataKey="moisture"
                    name="Kelembapan"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}
