"use client";

import { useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight, MdClose } from "react-icons/md";

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad = (n: number) => String(n).padStart(2, "0");
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addMonths = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth() + n, 1);
// format nilai input datetime-local (waktu lokal)
const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtDay = (d: Date) =>
  d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function formatRangeLabel(from: string, to: string) {
  const a = startOfDay(new Date(from));
  const b = startOfDay(new Date(to));
  return a.getTime() === b.getTime()
    ? fmtDay(a)
    : `${fmtDay(a)} – ${fmtDay(b)}`;
}

interface DateRangePickerProps {
  open: boolean;
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
  onClose: () => void;
}

function Month({
  month,
  today,
  start,
  end,
  onPick,
}: {
  month: Date;
  today: Date;
  start: Date | null;
  end: Date | null;
  onPick: (d: Date) => void;
}) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: month.getDay() }, () => null),
    ...Array.from({ length: days }, (_, i) => new Date(year, m, i + 1)),
  ];

  return (
    <div>
      <h4 className="text-center text-sm font-bold text-neutral-800 capitalize sm:text-base">
        {month.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}
      </h4>
      <div className="mt-3 grid grid-cols-7 text-center text-xs font-medium">
        {WEEKDAYS.map((w, i) => (
          <span
            key={w}
            className={`py-1 ${i === 0 ? "text-rose-500" : "text-neutral-500"}`}
          >
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`blank-${i}`} />;
          const t = d.getTime();
          const future = t > today.getTime();
          const isStart = start !== null && t === start.getTime();
          const isEnd = end !== null && t === end.getTime();
          const between =
            start !== null &&
            end !== null &&
            t > start.getTime() &&
            t < end.getTime();
          const isToday = t === today.getTime();
          const tone =
            isStart || isEnd
              ? "bg-primary text-white"
              : future
                ? "text-neutral-300"
                : isToday
                  ? "text-primary hover:bg-neutral-100"
                  : d.getDay() === 0
                    ? "text-rose-500 hover:bg-neutral-100"
                    : "text-neutral-800 hover:bg-neutral-100";
          return (
            <div
              key={t}
              className={`flex justify-center py-0.5 ${between ? "bg-primary/10" : ""} ${isStart && end ? "to-primary/10 bg-linear-to-r from-transparent from-50% to-50%" : ""} ${isEnd && start && start.getTime() !== t ? "from-primary/10 bg-linear-to-r from-50% to-transparent to-50%" : ""}`}
            >
              <button
                type="button"
                disabled={future}
                onClick={() => onPick(d)}
                aria-label={fmtDay(d)}
                aria-pressed={isStart || isEnd}
                className={`flex h-10 w-10 cursor-pointer flex-col items-center justify-center rounded-lg text-sm font-semibold transition disabled:cursor-not-allowed sm:h-11 sm:w-11 ${tone}`}
              >
                {d.getDate()}
                {isToday && (
                  <span className="-mt-0.5 text-[9px] leading-none font-bold">
                    Hari ini
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DateRangePicker({
  open,
  from,
  to,
  onApply,
  onClose,
}: DateRangePickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const today = startOfDay(new Date());
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [leftMonth, setLeftMonth] = useState(() => addMonths(today, -1));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const a = from ? startOfDay(new Date(from)) : null;
      const b = to ? startOfDay(new Date(to)) : null;
      setStart(a);
      setEnd(b);
      setLeftMonth(addMonths(b ?? startOfDay(new Date()), -1));
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, from, to]);

  const pick = (d: Date) => {
    if (!start || end || d.getTime() < start.getTime()) {
      setStart(d);
      setEnd(null);
    } else {
      setEnd(d);
    }
  };

  const apply = () => {
    if (!start) return;
    const last = end ?? start;
    const endOfLast = new Date(
      last.getFullYear(),
      last.getMonth(),
      last.getDate(),
      23,
      59,
    );
    const now = new Date();
    onApply(
      toLocalInput(start),
      toLocalInput(endOfLast > now ? now : endOfLast),
    );
  };

  const rightMonth = addMonths(leftMonth, 1);
  const canNext = rightMonth.getTime() < addMonths(today, 0).getTime();

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      className="m-auto w-[min(94vw,52rem)] rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-black/40"
    >
      <div className="p-5 sm:p-8">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-neutral-900 sm:text-2xl">
            Pilih Periode
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="cursor-pointer rounded-full p-1 text-neutral-600 hover:bg-neutral-100"
          >
            <MdClose size={24} />
          </button>
        </div>

        <div className="relative z-10 mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setLeftMonth(addMonths(leftMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="cursor-pointer rounded-full p-1 text-neutral-700 hover:bg-neutral-100"
          >
            <MdChevronLeft size={26} />
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => setLeftMonth(addMonths(leftMonth, 1))}
            aria-label="Bulan berikutnya"
            className="cursor-pointer rounded-full p-1 text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <MdChevronRight size={26} />
          </button>
        </div>

        <div className="-mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="hidden md:block">
            <Month
              month={leftMonth}
              today={today}
              start={start}
              end={end}
              onPick={pick}
            />
          </div>
          <Month
            month={rightMonth}
            today={today}
            start={start}
            end={end}
            onPick={pick}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-slate-50 px-5 py-4 sm:px-8">
        <p className="text-sm font-semibold text-neutral-600">
          {start
            ? end
              ? `${fmtDay(start)} – ${fmtDay(end)}`
              : fmtDay(start)
            : "Pilih tanggal mulai"}
        </p>
        <button
          type="button"
          disabled={!start}
          onClick={apply}
          className="bg-primary cursor-pointer rounded-xl px-5 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Terapkan
        </button>
      </div>
    </dialog>
  );
}
