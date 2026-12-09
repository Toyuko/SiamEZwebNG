"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Check, ExternalLink, Phone, UserRound } from "lucide-react";
import type { CalendarJobRecord, ManualCalendarEvent } from "@/lib/calendar/schedule";

export type PeekTarget =
  | { kind: "job"; job: CalendarJobRecord; rect: DOMRect }
  | { kind: "event"; event: ManualCalendarEvent; rect: DOMRect };

export type StaffChoice = { value: string; label: string };

const WIDTH = 288;

/**
 * Hover/focus preview of a card with the common actions. It never replaces the
 * full job panel (Open) — it is a shortcut, so everything here is also there.
 */
export function QuickView({
  target,
  timeLabel,
  statusLabel,
  conflict,
  staffChoices,
  pending,
  onOpen,
  onReassign,
  onDone,
  onPointerEnter,
  onPointerLeave,
}: {
  target: PeekTarget;
  timeLabel: string;
  statusLabel: string;
  conflict: boolean;
  staffChoices: StaffChoice[];
  pending: boolean;
  onOpen: () => void;
  onReassign: (staffId: string | null) => void;
  onDone: (() => void) | null;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: target.rect.top, left: target.rect.right + 8 });

  // Beside the card when there is room, otherwise on its left; kept on screen.
  useLayoutEffect(() => {
    const height = box.current?.offsetHeight ?? 240;
    const room = window.innerWidth - target.rect.right;
    const left = room >= WIDTH + 16 ? target.rect.right + 8 : Math.max(8, target.rect.left - WIDTH - 8);
    const top = Math.min(Math.max(8, target.rect.top), window.innerHeight - height - 8);
    setPos({ top, left });
  }, [target]);

  const isJob = target.kind === "job";
  const name = isJob ? target.job.customerName : target.event.title;
  const phone = isJob ? target.job.customerPhone : null;
  const service = isJob ? target.job.serviceName : target.event.serviceName ?? target.event.otherServiceName ?? "Appointment";
  const place = isJob
    ? [target.job.location, target.job.province ?? "Province needed"].filter(Boolean).join(" · ")
    : [target.event.location, target.event.province].filter(Boolean).join(" · ");
  const staffId = isJob ? target.job.staffId : target.event.staffId;
  const notes = isJob ? target.job.description : target.event.description;

  const row = (label: string, value: string | null | undefined) =>
    value ? (
      <div className="flex gap-2">
        <dt className="w-16 shrink-0 text-gray-600">{label}</dt>
        <dd className="min-w-0 flex-1 break-words font-medium text-gray-900">{value}</dd>
      </div>
    ) : null;

  const action =
    "inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-gray-300 px-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div
      ref={box}
      role="dialog"
      aria-label={`Quick view: ${name}`}
      className="fixed z-50 rounded-xl border border-gray-200 bg-white p-3 text-sm shadow-xl"
      style={{ top: pos.top, left: pos.left, width: WIDTH }}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <p className="truncate text-base font-bold text-gray-900">{name}</p>
      <p className="text-xs text-gray-700">
        {timeLabel} · {statusLabel}
        {conflict && <span className="ml-1 font-semibold text-red-700">· Double-booked</span>}
      </p>
      <dl className="mt-2 space-y-1">
        {row("Phone", phone)}
        {row("Service", service)}
        {row("Location", place)}
        {row("Staff", isJob ? target.job.staffName : target.event.staffName ?? "Unassigned")}
        {notes ? (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0 text-gray-600">Notes</dt>
            <dd className="line-clamp-3 min-w-0 flex-1 text-gray-900">{notes}</dd>
          </div>
        ) : null}
      </dl>
      <label className="mt-3 flex items-center gap-2">
        <UserRound className="h-4 w-4 shrink-0 text-gray-600" aria-hidden />
        <span className="sr-only">Reassign</span>
        <select
          className="h-9 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 text-sm"
          value={staffId ?? ""}
          disabled={pending}
          aria-label={`Reassign ${name}`}
          onChange={(event) => onReassign(event.target.value || null)}
        >
          <option value="">Unassigned</option>
          {staffChoices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <button type="button" className={action} onClick={onOpen}>
          <ExternalLink className="h-4 w-4" aria-hidden />
          Open
        </button>
        <button type="button" className={action} disabled={!onDone || pending} onClick={() => onDone?.()} title={onDone ? "Mark done" : "Only jobs can be marked done"}>
          <Check className="h-4 w-4" aria-hidden />
          Done
        </button>
        {phone ? (
          <a className={action} href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${name}`}>
            <Phone className="h-4 w-4" aria-hidden />
            Call
          </a>
        ) : (
          <button type="button" className={action} disabled title="No phone number">
            <Phone className="h-4 w-4" aria-hidden />
            Call
          </button>
        )}
      </div>
    </div>
  );
}
