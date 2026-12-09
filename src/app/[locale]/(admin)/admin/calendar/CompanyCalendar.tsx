"use client";

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type DragEvent as ReactDragEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, Copy, Filter, Info, Menu, PanelLeftClose, PanelLeftOpen, Plus, Printer, RefreshCw, Search, X } from "lucide-react";
import { useRouter as useAppRouter } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { formatThb } from "@/lib/jobs/intake";
import { detectProvince, provinceChipStyle, provinceOptions, provinceStyle } from "@/lib/calendar/provinces";
import { bangkokDateInputValue, bangkokDateTime, bangkokTimeInputValue } from "@/lib/jobs/intake";
import { canTransitionCaseStatus, CASE_STATUS_LABELS } from "@/lib/domain/case-status";
import {
  calendarRangeCacheKey,
  getCalendarRangeCache,
  putCalendarRangeCache,
} from "@/lib/calendar/client-cache";
import {
  CALENDAR_END_HOUR,
  CALENDAR_START_HOUR,
  MANUAL_EVENT_COLORS,
  MANUAL_EVENT_TYPES,
  PROVINCE_NEEDED_TOKEN,
  agendaDates,
  bangkokClockMinutes,
  calendarContext,
  calendarStatusMarker,
  calendarSummary,
  datesInRange,
  eventMatchesFilters,
  indexJobsByDate,
  jobMatchesFilters,
  jobsOnDate,
  jobsOnDateFromIndex,
  manualEventWindow,
  monthGridDates,
  movedManualEvent,
  nextCalendarDate,
  normalizeManualJobType,
  normalizeManualPlace,
  parseCalendarView,
  parseProvinceParam,
  preferredCalendarView,
  resolveCalendarSpan,
  serializeProvinces,
  shiftAnchor,
  shiftCalendarSpan,
  staffWorkloadCounts,
  threeDayDates,
  weekDates,
  type CalendarFilters,
  type CalendarJobRecord,
  type CalendarSpan,
  type CalendarViewName,
  type ManualCalendarEvent,
  type ManualEventDraft,
  type ScheduleWarning,
} from "@/lib/calendar/schedule";
import {
  assignCalendarProvinceAction,
  assignCalendarStaffAction,
  calendarHealthAction,
  deleteManualEventAction,
  rescheduleJobAction,
  saveManualEventAction,
  setCalendarJobStatusAction,
  syncCalendarAction,
} from "@/actions/company-calendar";
import {
  JOB_DURATION_MINUTES,
  OVERFLOW_STUB_PX,
  bangkokDateKey,
  bangkokMinutes,
  eventsOnDate,
  minutesOnDate,
  placeColumn,
  type DraftBlock,
} from "./gridLayout";
import {
  CARD_TEXT,
  CARD_SUBTEXT,
  UNASSIGNED_ACCENT,
  buildServiceColors,
  buildStaffColors,
  compactTimeRange,
  eventSwatch,
  jobSwatch,
  legendEntries,
  type ServiceColorMap,
  type Swatch,
} from "./serviceColors";
import { CalendarLegend } from "./CalendarLegend";
import { FilterChip, NewMenu, PopoverButton } from "./FilterChips";
import { eventMatchesQuick, jobMatchesQuick, rangeStats, visibleDates, type QuickFilter } from "./rangeStats";
import { busyItems, conflictsFor, eventBusy, eventKey, findConflicts, jobKey } from "./conflicts";
import { isWeekend, readPrefs, writePrefs } from "./prefs";
import { QuickView, type PeekTarget } from "./QuickView";
import { UndoToast, type ToastState } from "./UndoToast";

type EventEditor =
  | { mode: "create"; date: string; time: string; endTime?: string; staffId?: string; province?: string }
  | { mode: "edit"; id: string };

const SIDEBAR_COOKIE = "siamez-cal-sidebar";
/** Same choices the old Status select offered. */
const STATUS_CHIP_OPTIONS = [
  { value: "confirmed", label: "Confirmed" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "tbd", label: "TBD" },
];

function readSidebarOpen(): boolean {
  if (typeof document === "undefined") return true;
  const match = document.cookie.match(/(?:^|; )siamez-cal-sidebar=([^;]*)/);
  if (!match) return true;
  return match[1] !== "0";
}

function writeSidebarOpen(open: boolean) {
  document.cookie = `${SIDEBAR_COOKIE}=${open ? "1" : "0"}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
type StaffOption = { id: string; name: string | null; email: string };
type ServiceOption = { id: string; name: string };
type Health = { scheduled: number; linked: number; missing: number; duplicates: number; unscheduled: number } | null;
type Summary = {
  jobs: number;
  dealValueSatang: number;
  depositSatang: number;
  outstandingSatang: number;
  provinces: Array<{ name: string; count: number; color: string; textColor: string; accent: string }>;
};

const DESKTOP_VIEWS: CalendarViewName[] = ["day", "week", "month", "agenda"];
const MOBILE_VIEWS: CalendarViewName[] = ["day", "threeday", "week", "month", "agenda"];
const HOURS = Array.from({ length: CALENDAR_END_HOUR - CALENDAR_START_HOUR + 1 }, (_, index) => CALENDAR_START_HOUR + index);
const HOUR_PX = 64;
/** Drag, drop, resize and range-select snap to quarter hours. */
const SNAP_MINUTES = 15;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type CalendarNav = Partial<CalendarFilters & { view: CalendarViewName; date: string; from: string; to: string }> & {
  clearRange?: boolean;
};

type BrowseFilters = {
  provinces: string[];
  staffId: string;
  serviceId: string;
  status: string;
};

type JobPatch = {
  province?: string | null;
  start?: string | null;
  allDay?: boolean;
  staffId?: string | null;
  staffName?: string;
  status?: CalendarJobRecord["status"];
};

function browseFrom(filters: CalendarFilters): BrowseFilters {
  return {
    provinces: filters.provinces,
    staffId: filters.staffId,
    serviceId: filters.serviceId,
    status: filters.status || "all",
  };
}

function browseKey(filters: BrowseFilters) {
  return `${serializeProvinces(filters.provinces)}\n${filters.staffId}\n${filters.serviceId}\n${filters.status}`;
}

function applyJobPatch(job: CalendarJobRecord, patch: JobPatch | undefined): CalendarJobRecord {
  if (!patch) return job;
  return {
    ...job,
    ...(patch.province !== undefined ? { province: patch.province } : {}),
    ...(patch.start !== undefined ? { start: patch.start } : {}),
    ...(patch.allDay !== undefined ? { allDay: patch.allDay } : {}),
    ...(patch.staffId !== undefined ? { staffId: patch.staffId, staffName: patch.staffName ?? "TBD" } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
  };
}

function patchStillNeeded(job: CalendarJobRecord, patch: JobPatch): JobPatch | null {
  const next: JobPatch = {};
  if (patch.province !== undefined && job.province !== patch.province) next.province = patch.province;
  if (patch.start !== undefined && (job.start !== patch.start || job.allDay !== patch.allDay)) {
    next.start = patch.start;
    next.allDay = patch.allDay;
  }
  if (patch.staffId !== undefined && (job.staffId !== patch.staffId || job.staffName !== patch.staffName)) {
    next.staffId = patch.staffId;
    next.staffName = patch.staffName;
  }
  if (patch.status !== undefined && job.status !== patch.status) next.status = patch.status;
  return Object.keys(next).length ? next : null;
}

function clockLabel(iso: string, allDay: boolean) {
  if (allDay) return "Time TBD";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(iso))
    .replace(/\u202f/g, " ");
}

function bangkokHour(iso: string) {
  return Math.floor(bangkokMinutes(iso) / 60);
}

function jobDate(job: CalendarJobRecord) {
  if (!job.start) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(job.start));
}

function dayHeading(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${date}T12:00:00+07:00`));
}

function weekRangeTitle(start: string, end: string) {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  if (sameMonth) {
    const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", month: "long", year: "numeric" }).format(new Date(`${start}T12:00:00+07:00`));
    const [monthName, year] = label.split(" ");
    return `${monthName} ${Number(start.slice(-2))}–${Number(end.slice(-2))}, ${year}`;
  }
  return `${shortMonthDay(start)} – ${shortMonthDay(end)}, ${end.slice(0, 4)}`;
}

function monthTitle(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00+07:00`));
}

function shortMonthDay(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T12:00:00+07:00`));
}

function hourLabel(hour: number) {
  const suffix = hour < 12 ? "AM" : "PM";
  const value = hour % 12 || 12;
  return `${value} ${suffix}`;
}

/** "HH:MM" for a time input, from minutes after midnight. */
function minutesToClock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** "Dec 9, 10:15 AM" (Bangkok) or "Dec 9, time TBD", for toasts. */
function whenLabel(date: string, time: string | null) {
  return time ? `${shortMonthDay(date)}, ${clockLabel(`${date}T${time}:00+07:00`, false)}` : `${shortMonthDay(date)}, time TBD`;
}

/** "8:23 AM" from Bangkok minutes after midnight. */
function compactClock(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function timeValue(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function createHref(date: string, time: string) {
  return `/admin/jobs/new?date=${date}&time=${time}`;
}

type DragPayload = { kind: "job" | "event"; id: string };
type DropTime = string | null | "keep";

function writeDrag(transfer: DataTransfer, payload: DragPayload) {
  const raw = JSON.stringify(payload);
  transfer.setData("application/x-siamez-move", raw);
  transfer.setData("text/plain", raw);
  transfer.effectAllowed = "move";
}

function readDrag(transfer: DataTransfer): DragPayload | null {
  const raw = transfer.getData("application/x-siamez-move") || transfer.getData("text/plain");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DragPayload;
    if ((parsed.kind === "job" || parsed.kind === "event") && typeof parsed.id === "string") return parsed;
  } catch {
    if (!raw.startsWith("{")) return { kind: "job", id: raw };
  }
  return null;
}

function dropHandlers(date: string, time: DropTime, onDrop: (payload: DragPayload, date: string, time: DropTime) => void) {
  return {
    onDragOver: (event: { preventDefault: () => void; dataTransfer: DataTransfer }) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    onDrop: (event: { preventDefault: () => void; stopPropagation: () => void; dataTransfer: DataTransfer }) => {
      event.preventDefault();
      event.stopPropagation();
      const payload = readDrag(event.dataTransfer);
      if (payload) onDrop(payload, date, time);
    },
  };
}

function rememberCalendarView(nextView: CalendarViewName) {
  const context = calendarContext(window.innerWidth);
  const key = context === "narrow" ? "siamez-cal-narrow" : "siamez-cal-wide";
  document.cookie = `${key}=${nextView}; Path=/; Max-Age=31536000; SameSite=Lax`;
  document.cookie = `siamez-cal-context=${context}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function readCalendarPreference(context: "wide" | "narrow") {
  const key = context === "narrow" ? "siamez-cal-narrow" : "siamez-cal-wide";
  const match = document.cookie.match(new RegExp(`(?:^|; )${key}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function viewLabel(view: CalendarViewName) {
  if (view === "threeday") return "3-day";
  return view.charAt(0).toUpperCase() + view.slice(1);
}

function staffLabel(person: StaffOption) {
  return person.name || person.email;
}

function findAssignee(staff: StaffOption[], freelancers: StaffOption[], staffId: string | null) {
  if (!staffId) return null;
  return staff.find((person) => person.id === staffId) ?? freelancers.find((person) => person.id === staffId) ?? null;
}

function AssigneeOptions({ staff, freelancers }: { staff: StaffOption[]; freelancers: StaffOption[] }) {
  return (
    <>
      {staff.length > 0 && (
        <optgroup label="Staff">
          {staff.map((person) => (
            <option key={person.id} value={person.id}>{staffLabel(person)}</option>
          ))}
        </optgroup>
      )}
      {freelancers.length > 0 && (
        <optgroup label="Freelancers">
          {freelancers.map((person) => (
            <option key={person.id} value={person.id}>{staffLabel(person)}</option>
          ))}
        </optgroup>
      )}
    </>
  );
}

function waHref(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `66${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

/** "11:00" (24-hour, Bangkok) for screen-reader labels. */
function clock24(minutes: number) {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Card label, most useful first: "Ammon, Car registration, 11:00–14:00, Bay",
 * then staff, status and the day (cards in a column do not announce their day).
 */
function eventLabel(job: CalendarJobRecord) {
  let when = "Unscheduled";
  if (job.start && job.allDay) when = "time to be decided";
  else if (job.start) {
    const start = bangkokMinutes(job.start);
    when = `${clock24(start)}–${clock24(start + JOB_DURATION_MINUTES)}`;
  }
  const place = job.location || job.province || "Province needed";
  const staff = job.staffName && job.staffName !== "TBD" ? job.staffName : "Unassigned";
  const day = job.start ? `, ${dayHeading(bangkokDateInputValue(new Date(job.start)))}` : "";
  return `${job.customerName}, ${job.serviceName}, ${when}, ${place}, ${staff}, ${CASE_STATUS_LABELS[job.status].en}${day}`;
}

const EVENT_ACCENTS: Record<string, string> = {
  blue: "#2563eb",
  red: "#dc2626",
  emerald: "#059669",
  amber: "#d97706",
  purple: "#7c3aed",
  cyan: "#0891b2",
  pink: "#db2777",
  orange: "#ea580c",
  appointment: "#4b5563",
  deadline: "#dc2626",
  milestone: "#059669",
};

function eventAria(event: ManualCalendarEvent) {
  const service = event.serviceName ?? event.otherServiceName ?? "Appointment";
  const when = event.allDay ? "all day" : `${clock24(bangkokMinutes(event.start))}–${clock24(bangkokMinutes(event.end))}`;
  const place = event.location || event.province;
  const parts = [event.title, service, when, place, event.staffName ?? "Unassigned", dayHeading(bangkokDateInputValue(new Date(event.start)))];
  return parts.filter(Boolean).join(", ");
}

function eventChipStyle(event: { color: string | null; type: string; province?: string | null }) {
  if (event.province) return provinceChipStyle(event.province);
  const accent = EVENT_ACCENTS[event.color ?? ""] ?? EVENT_ACCENTS[event.type] ?? EVENT_ACCENTS.appointment;
  return {
    backgroundColor: `color-mix(in srgb, ${accent} 36%, white)`,
    color: "#111827",
    borderColor: accent,
    boxShadow: `inset 5px 0 0 ${accent}`,
  };
}

/**
 * One visible keyboard focus style for every control in the calendar (and its
 * dialogs), scoped here rather than in global CSS. Grid slots and cards draw
 * it inside their own edge (data-inset-focus) so neighbours do not hide it.
 */
const FOCUS_RINGS = [
  "[&_:is(button,a,select,input,textarea,summary,[tabindex]):focus-visible]:outline",
  "[&_:is(button,a,select,input,textarea,summary,[tabindex]):focus-visible]:outline-[3px]",
  "[&_:is(button,a,select,input,textarea,summary,[tabindex]):focus-visible]:outline-offset-2",
  "[&_:is(button,a,select,input,textarea,summary,[tabindex]):focus-visible]:outline-siam-blue",
  "[&_[data-inset-focus]:focus-visible]:!outline-offset-[-3px]",
].join(" ");

const ServiceColorContext = createContext<ServiceColorMap>(new Map());
/** Staff id → dot colour (sidebar dots and card initials). */
const StaffColorContext = createContext<ReadonlyMap<string, string>>(new Map());
/** Keys (jobKey / eventKey) of double-booked cards. */
const ConflictContext = createContext<ReadonlySet<string>>(new Set());

function useJobSwatch(job: CalendarJobRecord): Swatch {
  return jobSwatch(useContext(ServiceColorContext), job.serviceId);
}

function useEventSwatch(event: ManualCalendarEvent): Swatch {
  return eventSwatch(useContext(ServiceColorContext), event);
}

function useCardExtras(key: string, staffId: string | null) {
  const staffColors = useContext(StaffColorContext);
  const conflicts = useContext(ConflictContext);
  return { staffColor: staffId ? staffColors.get(staffId) : undefined, conflict: conflicts.has(key) };
}

function staffInitial(name: string | null | undefined) {
  if (!name || name === "TBD") return null;
  return name.trim().slice(0, 1).toUpperCase() || null;
}

function jobTimeRange(job: CalendarJobRecord) {
  if (!job.start) return "TBD";
  if (job.allDay) return "Time TBD";
  const start = bangkokMinutes(job.start);
  return compactTimeRange(start, start + JOB_DURATION_MINUTES);
}

function eventTimeRange(event: ManualCalendarEvent) {
  if (event.allDay) return "All day";
  return compactTimeRange(bangkokMinutes(event.start), bangkokMinutes(event.end));
}

function eventSubtitle(event: ManualCalendarEvent) {
  return event.serviceName ?? event.otherServiceName ?? (event.type === "appointment" ? "Appointment" : event.type === "deadline" ? "Deadline" : "Milestone");
}

export function CompanyCalendar({
  jobs: loadedJobs,
  unscheduled: loadedUnscheduled,
  events: loadedEvents,
  health,
  staff,
  freelancers,
  services,
  view,
  anchor,
  span,
  rangeError,
  filters: loadedFilters,
  canRepair,
  truncated,
  currentUserId,
  explicitView,
}: {
  jobs: CalendarJobRecord[];
  unscheduled: CalendarJobRecord[];
  events: ManualCalendarEvent[];
  health: Health;
  staff: StaffOption[];
  freelancers: StaffOption[];
  services: ServiceOption[];
  view: CalendarViewName;
  anchor: string;
  span: CalendarSpan | null;
  rangeError: string | null;
  filters: CalendarFilters;
  canRepair: boolean;
  truncated: boolean;
  currentUserId: string | null;
  explicitView: boolean;
}) {
  const router = useRouter();
  const appRouter = useAppRouter();
  const [updatedLabel, setUpdatedLabel] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledToNow = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pickedView = useRef(false);
  const openAppointmentRef = useRef<(date: string, time: string) => void>(() => undefined);
  const goRef = useRef<(next: CalendarNav) => void>(() => {});
  const [navPending, startNav] = useTransition();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overflowList, setOverflowList] = useState<{ date: string; items: DraftBlock[] } | null>(null);
  const [move, setMove] = useState<{ caseId: string; date: string; time: string; timeTbd: boolean; label: string } | null>(null);
  const dragged = useRef(false);
  const [warnings, setWarnings] = useState<ScheduleWarning[] | null>(null);
  const [warningMove, setWarningMove] = useState<{ caseId: string; date: string; time: string; timeTbd: boolean; undoable: boolean } | null>(null);
  const [nowMinutes, setNowMinutes] = useState(() => bangkokClockMinutes());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quick, setQuick] = useState<QuickFilter>("all");
  // Shift-click in the sidebar selects several staff; this is applied in the browser only.
  const [staffMulti, setStaffMulti] = useState<string[]>([]);
  const [hideWeekends, setHideWeekends] = useState(false);
  const [prefsReady, setPrefsReady] = useState(false);
  const [peek, setPeek] = useState<{ kind: "job" | "event"; id: string; rect: DOMRect } | null>(null);
  const peekTimer = useRef<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [eventConfirm, setEventConfirm] = useState<{ title: string; body: string; run: () => void } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [panel, setPanel] = useState<"sidebar" | "filters" | null>(null);
  const [searchOpen, setSearchOpen] = useState(Boolean(loadedFilters.q));
  const [draftQ, setDraftQ] = useState(loadedFilters.q);
  const [printing, setPrinting] = useState(false);
  const [paint, setPaint] = useState<{
    key: string;
    view: CalendarViewName;
    anchor: string;
    span: CalendarSpan | null;
    jobs: CalendarJobRecord[];
    unscheduled: CalendarJobRecord[];
    events: ManualCalendarEvent[];
    truncated: boolean;
  } | null>(null);
  const serverBrowse = browseFrom(loadedFilters);
  const serverBrowseKey = browseKey(serverBrowse);
  const [browse, setBrowse] = useState(serverBrowse);
  const [browseSource, setBrowseSource] = useState(serverBrowseKey);
  if (browseSource !== serverBrowseKey) {
    setBrowseSource(serverBrowseKey);
    setBrowse(serverBrowse);
  }
  const [healthState, setHealthState] = useState(health);
  const [patches, setPatches] = useState<Record<string, JobPatch>>({});
  const patchesRef = useRef(patches);
  patchesRef.current = patches;
  const [eventEdits, setEventEdits] = useState<Record<string, ManualCalendarEvent | null>>({});
  const eventEditsRef = useRef(eventEdits);
  eventEditsRef.current = eventEdits;
  const healthRequested = useRef(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [eventEditor, setEventEditor] = useState<EventEditor | null>(null);
  const [pickerMonth, setPickerMonth] = useState(`${anchor.slice(0, 7)}-01`);
  const [miniMonth, setMiniMonth] = useState(`${anchor.slice(0, 7)}-01`);

  const serverKey = calendarRangeCacheKey({ view, anchor, from: span?.from, to: span?.to });
  const displayView = paint?.view ?? view;
  const displayAnchor = paint?.anchor ?? anchor;
  const displaySpan = paint ? paint.span : span;
  const sourceJobs = paint?.jobs ?? loadedJobs;
  const sourceUnscheduled = paint?.unscheduled ?? loadedUnscheduled;
  const sourceEvents = paint?.events ?? loadedEvents;
  const sourceTruncated = paint?.truncated ?? truncated;

  const filters = useMemo(
    () => ({
      ...loadedFilters,
      provinces: browse.provinces,
      staffId: browse.staffId,
      serviceId: browse.serviceId,
      status: browse.status || "all",
    }),
    [loadedFilters, browse]
  );
  const patchedAll = useMemo(() => {
    const byId = new Map<string, CalendarJobRecord>();
    for (const job of sourceUnscheduled) byId.set(job.caseId, job);
    for (const job of sourceJobs) byId.set(job.caseId, job);
    return [...byId.values()].map((job) => applyJobPatch(job, patches[job.caseId]));
  }, [sourceJobs, sourceUnscheduled, patches]);
  // Filters first; the stat-pill quick filter applies on top, so the pills keep
  // counting everything the other filters allow.
  const staffSet = useMemo(() => (staffMulti.length ? new Set(staffMulti) : null), [staffMulti]);
  const filteredJobs = useMemo(
    () =>
      patchedAll.filter(
        (job) => job.start && jobMatchesFilters(job, filters) && (!staffSet || (job.staffId ? staffSet.has(job.staffId) : staffSet.has("tbd")))
      ),
    [patchedAll, filters, staffSet]
  );
  const jobs = useMemo(
    () => (quick === "all" ? filteredJobs : filteredJobs.filter((job) => jobMatchesQuick(job, quick, nowMs))),
    [filteredJobs, quick, nowMs]
  );
  const unscheduled = useMemo(
    () => patchedAll.filter((job) => !job.start && jobMatchesFilters(job, filters)),
    [patchedAll, filters]
  );
  const mergedEvents = useMemo(() => {
    const byId = new Map<string, ManualCalendarEvent>();
    for (const event of sourceEvents) byId.set(event.id, event);
    for (const [id, edit] of Object.entries(eventEdits)) {
      if (edit) byId.set(id, edit);
      else byId.delete(id);
    }
    return [...byId.values()];
  }, [sourceEvents, eventEdits]);
  const filteredEvents = useMemo(
    () =>
      mergedEvents.filter(
        (event) => eventMatchesFilters(event, filters) && (!staffSet || (event.staffId ? staffSet.has(event.staffId) : staffSet.has("tbd")))
      ),
    [mergedEvents, filters, staffSet]
  );
  const events = useMemo(
    () => (quick === "all" ? filteredEvents : filteredEvents.filter((event) => eventMatchesQuick(event, quick, nowMs))),
    [filteredEvents, quick, nowMs]
  );
  const summary = useMemo(
    () => calendarSummary(jobs),
    [jobs]
  );
  const jobsByDate = useMemo(() => indexJobsByDate(jobs), [jobs]);
  const serviceColors = useMemo(() => buildServiceColors(services), [services]);
  const staffColors = useMemo(() => buildStaffColors([...staff, ...freelancers]), [staff, freelancers]);
  // Double-booking looks at everything loaded, not just what the filters show:
  // a clash with a hidden appointment is still a clash.
  const allBusy = useMemo(() => busyItems(patchedAll, mergedEvents), [patchedAll, mergedEvents]);
  const conflicts = useMemo(() => findConflicts(allBusy), [allBusy]);
  const legend = useMemo(() => legendEntries(serviceColors, jobs, events), [serviceColors, jobs, events]);
  const staffCounts = useMemo(() => staffWorkloadCounts(jobs), [jobs]);

  const selected = useMemo(
    () => patchedAll.find((job) => job.caseId === selectedId) ?? null,
    [patchedAll, selectedId]
  );
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const week = weekDates(displayAnchor);
  const monthDates = monthGridDates(displayAnchor);
  const threeDays = threeDayDates(displayAnchor);
  const agenda = agendaDates(displayAnchor);
  const rangeDates = displaySpan ? datesInRange(displaySpan.from, displaySpan.to) : [];
  const showingRange = rangeDates.length > 0;
  const shownDates = visibleDates({ view: displayView, anchor: displayAnchor, rangeDates, week, threeDays, agenda, monthDates });
  const shownKey = shownDates.join(",");
  const todayInView = shownDates.includes(today);
  const stats = useMemo(() => {
    const byDate = indexJobsByDate(filteredJobs);
    const dates = shownKey.split(",");
    const rangeJobs = dates.flatMap((date) => jobsOnDateFromIndex(byDate, date));
    const rangeEvents = [...new Map(dates.flatMap((date) => eventsOnDate(filteredEvents, date)).map((event) => [event.id, event])).values()];
    return rangeStats(rangeJobs, rangeEvents, nowMs);
  }, [filteredJobs, filteredEvents, shownKey, nowMs]);
  const jobDates = useMemo(() => new Set(jobsByDate.keys()), [jobsByDate]);
  const mine = Boolean(currentUserId && staff.some((person) => person.id === currentUserId));
  const staffChipOptions = useMemo(
    () => [
      { value: "tbd", label: "Unassigned (TBD)" },
      ...staff.map((person) => ({ value: person.id, label: staffLabel(person) })),
      ...freelancers.map((person) => ({ value: person.id, label: `${staffLabel(person)} (freelancer)` })),
    ],
    [staff, freelancers]
  );
  const provinceChipOptions = useMemo(
    () => [{ value: PROVINCE_NEEDED_TOKEN, label: "Province needed" }, ...provinceOptions().map((name) => ({ value: name, label: name }))],
    []
  );
  const selectedStaff = staffMulti.length ? staffMulti : filters.staffId ? [filters.staffId] : [];
  const staffChoices = useMemo(
    () => [
      ...staff.map((person) => ({ value: person.id, label: staffLabel(person) })),
      ...freelancers.map((person) => ({ value: person.id, label: `${staffLabel(person)} (freelancer)` })),
    ],
    [staff, freelancers]
  );
  const serviceChipOptions = useMemo(() => services.map((service) => ({ value: service.id, label: service.name })), [services]);
  const activeFilterCount =
    (filters.staffId || staffMulti.length ? 1 : 0) + (filters.provinces.length ? 1 : 0) + (filters.serviceId ? 1 : 0) + (filters.status && filters.status !== "all" ? 1 : 0) + (quick !== "all" ? 1 : 0);

  useEffect(() => {
    setSidebarOpen(readSidebarOpen());
  }, []);

  // Restore saved filters once, unless the link already carries its own.
  useEffect(() => {
    const prefs = readPrefs();
    const params = new URLSearchParams(window.location.search);
    const linkHasFilters = ["provinces", "staff", "service", "status", "q"].some((key) => params.has(key));
    if (!linkHasFilters && (prefs.provinces.length || prefs.staffId || prefs.serviceId || prefs.status !== "all")) {
      const restored = { provinces: prefs.provinces, staffId: prefs.staffId, serviceId: prefs.serviceId, status: prefs.status };
      applyBrowse(restored);
      // On first load Next's router writes its own URL after child effects; write ours again once it has.
      window.setTimeout(() => writeBrowseUrl(restored), 0);
    }
    if (!linkHasFilters) {
      setQuick(prefs.quick);
      setStaffMulti(prefs.staffMulti);
    }
    setHideWeekends(prefs.hideWeekends);
    setPrefsReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    writePrefs({
      provinces: filters.provinces,
      staffId: filters.staffId,
      serviceId: filters.serviceId,
      status: filters.status || "all",
      quick,
      staffMulti,
      hideWeekends,
    });
  }, [prefsReady, filters.provinces, filters.staffId, filters.serviceId, filters.status, quick, staffMulti, hideWeekends]);

  useEffect(() => {
    putCalendarRangeCache(serverKey, {
      jobs: loadedJobs,
      unscheduled: loadedUnscheduled,
      events: loadedEvents,
      truncated,
    });
    setPaint((current) => (current && current.key !== serverKey ? current : null));
    scrolledToNow.current = false;
  }, [loadedJobs, loadedUnscheduled, loadedEvents, truncated, serverKey]);

  useEffect(() => {
    setUpdatedLabel(
      new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", hour: "numeric", minute: "2-digit" })
        .format(new Date())
        .replace(/\u202f/g, " ")
    );
  }, [loadedJobs, loadedEvents, displayAnchor, displayView]);

  useEffect(() => {
    if (scrolledToNow.current || showingRange || (displayView !== "week" && displayView !== "day" && displayView !== "threeday")) return;
    if (!week.includes(today) && displayView === "week") return;
    if (displayView === "day" && displayAnchor !== today) return;
    if (displayView === "threeday" && !threeDays.includes(today)) return;
    const node = scroller.current;
    if (!node) return;
    const target = Math.max(0, ((nowMinutes - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX - 80);
    requestAnimationFrame(() => {
      node.scrollTo({ top: target, behavior: "auto" });
      scrolledToNow.current = true;
    });
  }, [displayView, displayAnchor, week, threeDays, today, nowMinutes, showingRange]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMinutes(bangkokClockMinutes());
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMiniMonth(`${displayAnchor.slice(0, 7)}-01`);
  }, [displayAnchor]);

  useEffect(() => {
    setDraftQ(filters.q);
  }, [filters.q]);

  useEffect(() => {
    function onPop() {
      const params = new URLSearchParams(window.location.search);
      setBrowse({
        provinces: parseProvinceParam(params.get("provinces") ?? undefined),
        staffId: params.get("staff") ?? "",
        serviceId: params.get("service") ?? "",
        status: params.get("status") || "all",
      });
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    function beforePrint() {
      flushSync(() => setPrinting(true));
    }
    function afterPrint() {
      setPrinting(false);
    }
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, []);

  useEffect(() => {
    setPatches((current) => {
      const ids = Object.keys(current);
      if (ids.length === 0) return current;
      let changed = false;
      const next: typeof current = {};
      for (const caseId of ids) {
        const job = sourceJobs.find((item) => item.caseId === caseId) ?? sourceUnscheduled.find((item) => item.caseId === caseId);
        const kept = job ? patchStillNeeded(job, current[caseId]) : null;
        if (kept) next[caseId] = kept;
        if (!kept || kept !== current[caseId]) changed = true;
      }
      return changed ? next : current;
    });
  }, [sourceJobs, sourceUnscheduled]);

  useEffect(() => {
    const context = calendarContext(window.innerWidth);
    document.cookie = `siamez-cal-context=${context}; Path=/; Max-Age=31536000; SameSite=Lax`;
    if (explicitView || pickedView.current) return;
    pickedView.current = true;
    const desired = parseCalendarView(readCalendarPreference(context), preferredCalendarView(window.innerWidth));
    if (desired !== view) goRef.current({ view: desired });
  }, [explicitView, view]);

  useEffect(() => {
    if (!searchOpen || draftQ === filters.q) return;
    const timer = window.setTimeout(() => goRef.current({ q: draftQ }), 300);
    return () => window.clearTimeout(timer);
  }, [draftQ, searchOpen, filters.q]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "Escape") {
        setPeek(null);
        setEventConfirm(null);
        setSelectedId(null);
        setOverflowList(null);
        setWarnings(null);
        setMove(null);
        setPickerOpen(false);
        setSearchOpen(false);
        setPanel(null);
        setEventEditor(null);
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey || selectedId || move || warnings || eventEditor || eventConfirm) return;
      if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        goRef.current({ date: today, clearRange: true });
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goRef.current(stepRange(displaySpan, displayAnchor, displayView, -1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goRef.current(stepRange(displaySpan, displayAnchor, displayView, 1));
      } else if (event.key === "d" || event.key === "D") goRef.current({ view: "day", clearRange: true });
      else if (event.key === "w" || event.key === "W") goRef.current({ view: "week", clearRange: true });
      else if (event.key === "m" || event.key === "M") goRef.current({ view: "month", clearRange: true });
      else if (event.key === "a" || event.key === "A") goRef.current({ view: "agenda", clearRange: true });
      else if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        openAppointmentRef.current(displayAnchor, "09:00");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [displayAnchor, displayView, today, selectedId, move, warnings, displaySpan, eventEditor, eventConfirm]);

  function buildHref(next: CalendarNav) {
    const params = new URLSearchParams();
    const settingRange = Boolean(next.from && next.to);
    const clearingRange = Boolean(next.clearRange) || (next.date !== undefined && !settingRange);
    const kept = !settingRange && !clearingRange ? displaySpan : null;
    const nextFrom = settingRange ? next.from! : kept?.from;
    const nextTo = settingRange ? next.to! : kept?.to;
    params.set("date", nextFrom ?? next.date ?? displayAnchor);
    params.set("view", next.view ?? displayView);
    if (nextFrom && nextTo) {
      params.set("from", nextFrom);
      params.set("to", nextTo);
    }
    const provinces = next.provinces ?? filters.provinces;
    if (provinces.length) params.set("provinces", serializeProvinces(provinces));
    const staffId = next.staffId ?? filters.staffId;
    const serviceId = next.serviceId ?? filters.serviceId;
    const status = next.status ?? filters.status;
    const q = next.q ?? filters.q;
    if (staffId) params.set("staff", staffId);
    if (serviceId) params.set("service", serviceId);
    if (status && status !== "all") params.set("status", status);
    if (q) params.set("q", q);
    return `/admin/calendar?${params.toString()}`;
  }

  function go(next: CalendarNav) {
    if (next.view) rememberCalendarView(next.view);
    const settingRange = Boolean(next.from && next.to);
    const clearingRange = Boolean(next.clearRange) || (next.date !== undefined && !settingRange);
    const kept = !settingRange && !clearingRange ? displaySpan : null;
    const nextFrom = settingRange ? next.from! : kept?.from;
    const nextTo = settingRange ? next.to! : kept?.to;
    const nextView = next.view ?? displayView;
    const nextAnchor = nextFrom ?? next.date ?? displayAnchor;
    const cacheKey = calendarRangeCacheKey({ view: nextView, anchor: nextAnchor, from: nextFrom, to: nextTo });
    const cached = getCalendarRangeCache(cacheKey, { allowStale: true });
    if (cached) {
      setPaint({
        key: cacheKey,
        view: nextView,
        anchor: nextAnchor,
        span: nextFrom && nextTo ? { from: nextFrom, to: nextTo } : null,
        jobs: cached.jobs,
        unscheduled: cached.unscheduled,
        events: cached.events,
        truncated: cached.truncated,
      });
    }
    startNav(() => router.push(buildHref(next)));
  }

  function goToday() {
    if (!displaySpan && displayAnchor === today) {
      const target = Math.max(0, ((nowMinutes - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX - 80);
      scroller.current?.scrollTo({ top: target, behavior: "smooth" });
      return;
    }
    go({ date: today, clearRange: true });
  }
  goRef.current = go;

  function toggleSidebar() {
    setSidebarOpen((open) => {
      const next = !open;
      writeSidebarOpen(next);
      return next;
    });
  }

  useEffect(() => {
    const previous = stepRange(displaySpan, displayAnchor, displayView, -1);
    const following = stepRange(displaySpan, displayAnchor, displayView, 1);
    router.prefetch(buildHref(previous));
    router.prefetch(buildHref(following));
  }, [displayAnchor, displayView, displaySpan, filters.staffId, filters.serviceId, filters.status, filters.q, filters.provinces, router]);

  function writeBrowseUrl(next: BrowseFilters) {
    const params = new URLSearchParams(window.location.search);
    if (next.provinces.length) params.set("provinces", serializeProvinces(next.provinces));
    else params.delete("provinces");
    if (next.staffId) params.set("staff", next.staffId);
    else params.delete("staff");
    if (next.serviceId) params.set("service", next.serviceId);
    else params.delete("service");
    if (next.status && next.status !== "all") params.set("status", next.status);
    else params.delete("status");
    const search = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  }

  function applyBrowse(next: Partial<BrowseFilters>) {
    const merged: BrowseFilters = {
      provinces: next.provinces ?? filters.provinces,
      staffId: next.staffId ?? filters.staffId,
      serviceId: next.serviceId ?? filters.serviceId,
      status: next.status ?? (filters.status || "all"),
    };
    if (loadedFilters.q.trim().length >= 2) {
      go(merged);
      return;
    }
    setBrowse(merged);
    writeBrowseUrl(merged);
  }

  /** Click picks one person; shift-click adds or removes people. */
  function selectStaff(staffId: string, additive: boolean) {
    if (!additive || !staffId) {
      setStaffMulti([]);
      applyBrowse({ staffId });
      return;
    }
    const base = selectedStaff;
    const next = base.includes(staffId) ? base.filter((id) => id !== staffId) : [...base, staffId];
    if (next.length <= 1) {
      setStaffMulti([]);
      applyBrowse({ staffId: next[0] ?? "" });
      return;
    }
    if (filters.staffId) applyBrowse({ staffId: "" });
    setStaffMulti(next);
  }

  function applyProvinces(next: string[]) {
    applyBrowse({ provinces: next });
  }

  function toggleProvince(name: string) {
    if (name === PROVINCE_NEEDED_TOKEN) {
      applyProvinces(filters.provinces.length === 1 && filters.provinces[0] === "" ? [] : [""]);
      return;
    }
    const next = filters.provinces.includes(name)
      ? filters.provinces.filter((item) => item !== name)
      : [...filters.provinces, name];
    applyProvinces(next);
  }

  function clearBrowseFilters() {
    setQuick("all");
    setStaffMulti([]);
    if (loadedFilters.q.trim()) {
      go({ provinces: [], staffId: "", serviceId: "", status: "all", q: "" });
      return;
    }
    applyBrowse({ provinces: [], staffId: "", serviceId: "", status: "all" });
  }

  function openHealth() {
    if (healthRequested.current || healthState) return;
    healthRequested.current = true;
    void calendarHealthAction().then((result) => {
      if (result.ok) setHealthState(result.health);
      else healthRequested.current = false;
    });
  }

  function run(action: () => Promise<{ ok: boolean; error?: string; confirm?: ScheduleWarning[]; report?: { scanned: number; already: number; added: number; unscheduled: number; errors: number } }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok && result.confirm?.length) {
        setWarnings(result.confirm);
        return;
      }
      if (!result.ok) {
        setError(result.error ?? "Unable to reschedule job.");
        setMove(null);
        return;
      }
      if (result.report) {
        const item = result.report;
        setReport(`Jobs scanned: ${item.scanned}. Already scheduled: ${item.already}. Added to calendar: ${item.added}. Unscheduled: ${item.unscheduled}. Errors: ${item.errors}.`);
      }
      setWarnings(null);
      setWarningMove(null);
      setMove(null);
      router.refresh();
    });
  }

  function rememberPatch(caseId: string, patch: JobPatch) {
    setPatches((current) => ({ ...current, [caseId]: { ...current[caseId], ...patch } }));
  }

  function restorePatch(caseId: string, previous: JobPatch | undefined) {
    setPatches((current) => {
      const next = { ...current };
      if (previous) next[caseId] = previous;
      else delete next[caseId];
      return next;
    });
  }

  function eventFromDraft(input: ManualEventDraft, id: string): ManualCalendarEvent | null {
    const span = manualEventWindow({
      date: input.date,
      time: input.time,
      endDate: input.endDate,
      endTime: input.endTime,
      allDay: input.allDay,
    });
    if (!span) return null;
    const place = normalizeManualPlace(input);
    const jobType = normalizeManualJobType(input);
    const person = findAssignee(staff, freelancers, input.staffId);
    const serviceName = jobType.serviceId
      ? services.find((item) => item.id === jobType.serviceId)?.name ?? null
      : jobType.otherServiceName;
    const type = input.type === "deadline" || input.type === "milestone" ? input.type : "appointment";
    return {
      id,
      title: input.title.trim(),
      description: input.description.trim() || null,
      start: span.start.toISOString(),
      end: span.end.toISOString(),
      allDay: input.allDay,
      type,
      color: input.color.trim() || null,
      staffId: input.staffId,
      staffName: person ? staffLabel(person) : null,
      location: place.location,
      province: place.province,
      serviceId: jobType.serviceId,
      otherServiceName: jobType.otherServiceName,
      serviceName,
    };
  }

  function requestReschedule(caseId: string, date: string, time: string, timeTbd: boolean, acknowledge = false, undoable = false) {
    const original = patchedAll.find((job) => job.caseId === caseId) ?? null;
    const clock = timeTbd ? "00:00" : time;
    const scheduled = bangkokDateTime(date, clock);
    if (!scheduled) {
      setError("Enter a valid date and time.");
      return;
    }
    const previous = patchesRef.current[caseId];
    rememberPatch(caseId, { start: scheduled.toISOString(), allDay: timeTbd });
    setError(null);
    setMove(null);
    setWarnings(null);
    setWarningMove(null);
    startTransition(async () => {
      const result = await rescheduleJobAction(caseId, {
        date,
        time: timeTbd ? null : time,
        timeTbd,
        acknowledge,
      });
      if (!result.ok && result.confirm?.length) {
        restorePatch(caseId, previous);
        setWarningMove({ caseId, date, time, timeTbd, undoable });
        setWarnings(result.confirm);
        return;
      }
      if (!result.ok) {
        restorePatch(caseId, previous);
        setError(result.error ?? "Unable to reschedule job.");
        return;
      }
      if (undoable && original?.start) {
        const back = { date: jobDate(original), time: clockOf(original.start, original.allDay) ?? "09:00", timeTbd: original.allDay };
        setToast({
          id: Date.now(),
          message: `Moved ${original.customerName} to ${whenLabel(date, timeTbd ? null : time)}`,
          // Restoring the old slot is acknowledged: it was already booked there.
          undo: () => requestReschedule(caseId, back.date, back.time, back.timeTbd, true, false),
        });
      }
    });
  }

  /** Saves a changed manual appointment (move, resize, reassign) optimistically, asks first on a staff double-booking, and offers Undo. */
  function saveEventChange(manual: ManualCalendarEvent, input: ManualEventDraft, message: string, undoable = true) {
    const commit = () => {
      const optimistic = eventFromDraft(input, manual.id);
      const previous = eventEditsRef.current[manual.id];
      if (optimistic) setEventEdits((current) => ({ ...current, [manual.id]: optimistic }));
      setError(null);
      setEventEditor(null);
      setEventConfirm(null);
      startTransition(async () => {
        const result = await saveManualEventAction(input);
        if (!result.ok) {
          setEventEdits((current) => {
            const next = { ...current };
            if (previous === undefined) delete next[manual.id];
            else next[manual.id] = previous;
            return next;
          });
          setError(result.error);
          return;
        }
        if (!undoable) return;
        const back = movedManualEvent(manual, bangkokDateInputValue(new Date(manual.start)), manual.allDay ? null : clockOf(manual.start, false));
        if (!back || !optimistic) return;
        setToast({
          id: Date.now(),
          message,
          undo: () => saveEventChange(optimistic, back, `Restored ${manual.title}`, false),
        });
      });
    };
    const candidate = eventFromDraft(input, manual.id);
    const busy = candidate ? eventBusy(candidate) : null;
    const clashes = busy ? conflictsFor(busy, allBusy) : [];
    if (clashes.length && candidate) {
      setEventConfirm({
        title: "Double-booking",
        body: `${candidate.staffName ?? "This person"} already has ${clashes.map((item) => item.label).join(", ")} at that time. Save anyway?`,
        run: commit,
      });
      return;
    }
    commit();
  }

  function eventStart(manual: ManualCalendarEvent) {
    return { date: bangkokDateInputValue(new Date(manual.start)), time: manual.allDay ? null : clockOf(manual.start, false) };
  }

  function resizeEvent(id: string, date: string, endMinutes: number) {
    const manual = events.find((item) => item.id === id);
    if (!manual || manual.allDay) return;
    const start = eventStart(manual);
    const base = movedManualEvent(manual, start.date, start.time);
    if (!base) return;
    const endTime = minutesToClock(endMinutes);
    if (base.endDate === date && base.endTime === endTime) return;
    saveEventChange(manual, { ...base, endDate: date, endTime }, `${manual.title} now ends at ${clockLabel(`${date}T${endTime}:00+07:00`, false)}`);
  }

  function reassignEvent(id: string, staffId: string | null) {
    const manual = mergedEvents.find((item) => item.id === id);
    if (!manual) return;
    const start = eventStart(manual);
    const base = movedManualEvent(manual, start.date, start.time);
    if (!base) return;
    const person = findAssignee(staff, freelancers, staffId);
    saveEventChange(manual, { ...base, staffId }, `Assigned ${manual.title} to ${person ? staffLabel(person) : "nobody"}`);
  }

  function assignStaff(caseId: string, staffId: string | null) {
    const previous = patchesRef.current[caseId];
    const person = findAssignee(staff, freelancers, staffId);
    rememberPatch(caseId, { staffId, staffName: person ? staffLabel(person) : "TBD" });
    setError(null);
    startTransition(async () => {
      const result = await assignCalendarStaffAction(caseId, staffId);
      if (!result.ok) {
        restorePatch(caseId, previous);
        setError(result.error ?? "Unable to change staff.");
      }
    });
  }

  function markStatus(caseId: string, status: "completed" | "cancelled") {
    const previous = patchesRef.current[caseId];
    rememberPatch(caseId, { status });
    setError(null);
    startTransition(async () => {
      const result = await setCalendarJobStatusAction(caseId, status);
      if (!result.ok) {
        restorePatch(caseId, previous);
        setError(result.error ?? "Unable to update the job.");
      }
    });
  }

  // Quick view: open after a short hover (or at once on focus), close a moment after leaving so the pointer can reach it.
  function clearPeekTimer() {
    if (peekTimer.current) window.clearTimeout(peekTimer.current);
    peekTimer.current = null;
  }
  function showPeek(kind: "job" | "event", id: string, element: HTMLElement, immediate: boolean) {
    clearPeekTimer();
    const open = () => setPeek({ kind, id, rect: element.getBoundingClientRect() });
    if (immediate) open();
    else peekTimer.current = window.setTimeout(open, 350);
  }
  function hidePeek(immediate = false) {
    clearPeekTimer();
    if (immediate) setPeek(null);
    else peekTimer.current = window.setTimeout(() => setPeek(null), 200);
  }

  function clockOf(iso: string | null, allDay: boolean) {
    if (!iso || allDay) return null;
    return bangkokTimeInputValue(new Date(iso));
  }

  function handleDrop(payload: DragPayload, date: string, requested: DropTime) {
    if (payload.kind === "job") {
      const job = [...jobs, ...unscheduled].find((item) => item.caseId === payload.id);
      const time = requested === "keep" ? (job?.start ? clockOf(job.start, job.allDay) : "09:00") : requested;
      const timeTbd = time === null;
      if (job?.start && jobDate(job) === date && clockOf(job.start, job.allDay) === time) return;
      setSelectedId(null);
      // Saved at once with an Undo toast; the server still asks before a staff double-booking.
      requestReschedule(payload.id, date, time ?? "09:00", timeTbd, false, true);
      return;
    }
    const manual = events.find((item) => item.id === payload.id);
    if (!manual) return;
    const time = requested === "keep" ? clockOf(manual.start, manual.allDay) : requested;
    if (bangkokDateInputValue(new Date(manual.start)) === date && clockOf(manual.start, manual.allDay) === time) return;
    const input = movedManualEvent(manual, date, time);
    if (!input) return;
    saveEventChange(manual, input, `Moved ${manual.title} to ${whenLabel(date, time)}`);
  }

  function openAppointment(date: string, time: string, endTime?: string) {
    setSelectedId(null);
    setPeek(null);
    setEventEditor({
      mode: "create",
      date,
      time,
      endTime,
      staffId: filters.staffId && filters.staffId !== "tbd" ? filters.staffId : undefined,
      province: filters.provinces.length === 1 && filters.provinces[0] ? filters.provinces[0] : undefined,
    });
  }

  openAppointmentRef.current = openAppointment;

  function openSearchResult(job: CalendarJobRecord) {
    const date = jobDate(job) || displayAnchor;
    setSelectedId(job.caseId);
    setSearchOpen(false);
    setDraftQ("");
    go({ date, q: "", view: displayView === "month" ? "day" : displayView });
  }

  const peekTarget: PeekTarget | null = (() => {
    if (!peek) return null;
    if (peek.kind === "job") {
      const job = patchedAll.find((item) => item.caseId === peek.id);
      return job ? { kind: "job", job, rect: peek.rect } : null;
    }
    const event = mergedEvents.find((item) => item.id === peek.id);
    return event ? { kind: "event", event, rect: peek.rect } : null;
  })();
  const closeToast = useCallback(() => setToast(null), []);

  const title = showingRange && displaySpan
    ? weekRangeTitle(displaySpan.from, displaySpan.to)
    : displayView === "month"
      ? monthTitle(displayAnchor)
      : displayView === "week"
        ? weekRangeTitle(week[0], week[6])
        : displayView === "threeday"
          ? `${shortMonthDay(threeDays[0])} – ${shortMonthDay(threeDays[2])}`
          : displayView === "agenda"
            ? `${shortMonthDay(agenda[0])} – ${shortMonthDay(agenda[agenda.length - 1])}`
            : dayHeading(displayAnchor);
  const compactTitle = showingRange && displaySpan
    ? `${shortMonthDay(displaySpan.from)} – ${shortMonthDay(displaySpan.to)}`
    : displayView === "month"
      ? monthTitle(displayAnchor)
      : displayView === "week"
        ? `${shortMonthDay(week[0])} – ${Number(week[6].slice(-2))}`
        : displayView === "day" || displayView === "agenda"
          ? shortMonthDay(displayAnchor)
          : `${shortMonthDay(threeDays[0])} – ${Number(threeDays[2].slice(-2))}`;

  const gridDays =
    displayView === "week" ? (hideWeekends ? week.filter((date) => !isWeekend(date)) : week) : displayView === "threeday" ? threeDays : [displayAnchor];

  return (
    <ServiceColorContext.Provider value={serviceColors}>
    <StaffColorContext.Provider value={staffColors}>
    <ConflictContext.Provider value={conflicts.keys}>
    {/* display:contents wrapper so the focus style also reaches dialogs, the quick view and the toast. */}
    <div className={`contents ${FOCUS_RINGS}`}>
      {/* Negative margins cancel AdminChrome main padding (p-4 / md:p-6, pb-24) so the calendar fills the screen and only its own panes scroll. */}
      <div className="print:hidden -mx-4 -mb-24 -mt-4 flex h-[calc(100dvh-3.5rem)] flex-col bg-white pb-[env(safe-area-inset-bottom)] text-gray-900 md:-mx-6 md:-mt-6 dark:bg-gray-950 dark:text-gray-100">
        {navPending && <div className="h-0.5 shrink-0 animate-pulse bg-siam-blue" aria-hidden />}
        <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-gray-200 px-2 py-1.5 dark:border-gray-800 sm:gap-2 sm:px-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label={sidebarOpen ? "Collapse calendar sidebar" : "Expand calendar sidebar"}
            aria-pressed={sidebarOpen}
            onClick={() => {
              if (window.innerWidth >= 1024) toggleSidebar();
              else setPanel("sidebar");
            }}
          >
            {sidebarOpen ? <PanelLeftClose className="hidden h-5 w-5 lg:block" /> : <PanelLeftOpen className="hidden h-5 w-5 lg:block" />}
            <Menu className="h-5 w-5 lg:hidden" />
          </button>
          <div className="flex items-center gap-0.5 rounded-lg border border-gray-200 p-0.5 dark:border-gray-700">
            <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Previous" onClick={() => go(stepRange(displaySpan, displayAnchor, displayView, -1))}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={todayInView}
              title={todayInView ? "Today is already in view" : "Go to today (T)"}
              className="h-9 rounded-md px-3 text-sm font-semibold text-gray-900 hover:bg-gray-100 disabled:cursor-default disabled:font-medium disabled:text-gray-400 disabled:hover:bg-transparent dark:text-gray-100 dark:hover:bg-gray-800"
              onClick={goToday}
            >
              Today
            </button>
            <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Next" onClick={() => go(stepRange(displaySpan, displayAnchor, displayView, 1))}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Refresh calendar"
            onClick={() => {
              setUpdatedLabel(
                new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", hour: "numeric", minute: "2-digit" })
                  .format(new Date())
                  .replace(/\u202f/g, " ")
              );
              appRouter.refresh();
            }}
          >
            <RefreshCw className={`h-4 w-4 ${navPending ? "animate-spin" : ""}`} />
          </button>
          <div className="relative min-w-0 flex-1 basis-40">
            <button
              type="button"
              className="w-full truncate px-1 text-left text-base font-semibold sm:text-lg"
              aria-expanded={pickerOpen}
              aria-label={`Set a date range, ${title}`}
              onClick={() => {
                setPickerMonth(`${(displaySpan?.from ?? displayAnchor).slice(0, 7)}-01`);
                setPickerOpen((open) => !open);
              }}
            >
              <span className="lg:hidden">{compactTitle}</span>
              <span className="hidden lg:inline">{title}</span>
            </button>
            {pickerOpen && (
              <div className="absolute left-0 top-10 z-30 w-80 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-900">
                <DateRangePicker
                  span={displaySpan}
                  anchor={displayAnchor}
                  today={today}
                  jobDates={jobDates}
                  monthAnchor={pickerMonth}
                  onMonth={setPickerMonth}
                  onApply={(next) => {
                    setPickerOpen(false);
                    go({ from: next.from, to: next.to, date: next.from });
                  }}
                  onClear={() => {
                    setPickerOpen(false);
                    go({ date: displayAnchor, clearRange: true });
                  }}
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
            <div className="hidden rounded-lg bg-gray-100 p-0.5 lg:flex dark:bg-gray-900" role="tablist" aria-label="Calendar view">
              {DESKTOP_VIEWS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={displayView === item}
                  className={`h-9 rounded-md px-2.5 text-sm ${displayView === item ? "bg-white font-semibold text-siam-blue shadow-sm dark:bg-gray-800" : "text-gray-600 dark:text-gray-300"}`}
                  onClick={() => go({ view: item, clearRange: true })}
                >
                  {viewLabel(item)}
                </button>
              ))}
              {displayView === "threeday" && (
                <button type="button" role="tab" aria-selected className="h-9 rounded-md bg-white px-2.5 text-sm font-semibold text-siam-blue shadow-sm dark:bg-gray-800">
                  3-day
                </button>
              )}
            </div>
            <label className="lg:hidden">
              <span className="sr-only">Calendar view</span>
              <select
                className="h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-600 dark:bg-gray-900"
                value={displayView}
                aria-label="Calendar view"
                onChange={(event) => go({ view: event.target.value as CalendarViewName, clearRange: true })}
              >
                {MOBILE_VIEWS.map((item) => (
                  <option key={item} value={item}>{viewLabel(item)}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-100 lg:hidden dark:hover:bg-gray-800"
              aria-label="Filters"
              onClick={() => setPanel("filters")}
            >
              <Filter className="h-5 w-5" />
            </button>
            <button
              type="button"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 ${searchOpen ? "bg-gray-100 dark:bg-gray-800" : ""}`}
              aria-label="Search appointments"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((open) => !open)}
            >
              <Search className="h-5 w-5" />
            </button>
            <NewMenu
              items={[
                { label: "Appointment", hint: "Quick booking on the calendar", onSelect: () => openAppointment(displayAnchor, "09:00") },
                { label: "Job", hint: "Full job with client and invoice", onSelect: () => router.push(createHref(displayAnchor, "09:00")) },
              ]}
            />
            <button
              type="button"
              className="hidden h-10 w-10 items-center justify-center rounded-lg border border-gray-300 hover:bg-gray-50 lg:inline-flex dark:border-gray-600 dark:hover:bg-gray-900"
              aria-label="Print this view"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </header>

        {rangeError && (
          <p className="shrink-0 border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100" role="alert">
            {rangeError}
          </p>
        )}
        {/* Row 2: filter chips on the left, stat pills + legend on the right. The custom date range lives in the title popover.
            Below lg the row scrolls sideways instead of wrapping (popovers are fixed-positioned so they are not clipped). */}
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto overscroll-x-contain border-b border-gray-200 px-3 py-1.5 lg:overflow-visible dark:border-gray-800" role="toolbar" aria-label="Filters and summary">
          <FilterChip
            label="Staff"
            allLabel="Everyone"
            options={staffChipOptions}
            selected={selectedStaff}
            multi
            onSelect={(staffId) => selectStaff(staffId, true)}
            onClear={() => selectStaff("", false)}
          />
          <FilterChip
            label="Province"
            allLabel="All"
            multi
            options={provinceChipOptions}
            selected={filters.provinces.map((name) => name || PROVINCE_NEEDED_TOKEN)}
            onSelect={toggleProvince}
            onClear={() => applyProvinces([])}
          />
          <FilterChip
            label="Service"
            allLabel="All"
            options={serviceChipOptions}
            selected={filters.serviceId ? [filters.serviceId] : []}
            onSelect={(serviceId) => applyBrowse({ serviceId })}
            onClear={() => applyBrowse({ serviceId: "" })}
          />
          <FilterChip
            label="Status"
            allLabel="All"
            options={STATUS_CHIP_OPTIONS}
            selected={filters.status && filters.status !== "all" ? [filters.status] : []}
            onSelect={(status) => applyBrowse({ status })}
            onClear={() => applyBrowse({ status: "all" })}
          />
          {activeFilterCount > 0 && (
            <button
              type="button"
              className="h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-siam-blue lg:h-9 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue dark:hover:bg-gray-800"
              onClick={clearBrowseFilters}
            >
              Clear all ({activeFilterCount})
            </button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1.5" role="group" aria-label="Summary for the dates shown. Click a count to filter by it.">
            {(
              [
                { key: "all", label: "Total", value: stats.total },
                { key: "upcoming", label: "Upcoming", value: stats.upcoming },
                { key: "done", label: "Done", value: stats.done },
                { key: "unassigned", label: "Unassigned", value: stats.unassigned },
              ] as const
            ).map((pill) => {
              const pressed = quick === pill.key;
              const warn = pill.key === "unassigned" && pill.value > 0 && !pressed;
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={pressed}
                  title={pill.key === "all" ? "Show everything" : `Show only ${pill.label.toLowerCase()}`}
                  className={`inline-flex h-11 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-sm lg:h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue focus-visible:ring-offset-1 ${
                    pressed
                      ? "border-siam-navy bg-siam-navy text-white"
                      : warn
                        ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                  }`}
                  onClick={() => setQuick(pressed && pill.key !== "all" ? "all" : pill.key)}
                >
                  {pill.label}
                  <span className="font-bold tabular-nums">{pill.value}</span>
                </button>
              );
            })}
            <PopoverButton label="Legend" icon={<Info className="h-5 w-5" aria-hidden />}>
              <CalendarLegend entries={legend} compact />
            </PopoverButton>
            {updatedLabel && <span className="hidden whitespace-nowrap text-xs text-gray-600 2xl:inline dark:text-gray-400">Updated {updatedLabel}</span>}
          </div>
        </div>
        {/* The legend is the (i) button in row 2 on every screen size now. */}

        {searchOpen && (
          <div className="shrink-0 border-b border-gray-200 px-3 py-2 dark:border-gray-800">
            <input
              autoFocus
              value={draftQ}
              onChange={(event) => setDraftQ(event.target.value)}
              placeholder="Search customer, work ID, phone, service, staff…"
              aria-label="Search appointments"
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base dark:border-gray-600 dark:bg-gray-900"
            />
            {draftQ.trim().length >= 2 && (
              <ul className="mt-2 max-h-64 overflow-auto" aria-label="Search results">
                {jobs.length === 0 && events.length === 0 && <li className="py-2 text-sm text-gray-500">No matching jobs or events.</li>}
                {events.slice(0, 8).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-900"
                      onClick={() => {
                        const date = jobDate({ start: item.start } as CalendarJobRecord) || displayAnchor;
                        setSelectedId(null);
                        setEventEditor({ mode: "edit", id: item.id });
                        setSearchOpen(false);
                        setDraftQ("");
                        go({ date, q: "", view: displayView === "month" ? "day" : displayView });
                      }}
                    >
                      <span className="font-medium">{item.title}</span>
                      <span className="text-sm text-gray-600 dark:text-gray-300">
                        Event · {dayHeading(jobDate({ start: item.start } as CalendarJobRecord))} · {clockLabel(item.start, item.allDay)}
                      </span>
                    </button>
                  </li>
                ))}
                {jobs.slice(0, 8).map((job) => (
                  <li key={job.caseId}>
                    <button type="button" className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-900" onClick={() => openSearchResult(job)}>
                      <span className="font-medium">{job.customerName}</span>
                      <span className="text-sm text-gray-600 dark:text-gray-300">
                        {jobDate(job) ? `${dayHeading(jobDate(job))} · ${job.start ? clockLabel(job.start, job.allDay) : "Unscheduled"}` : "Unscheduled"}
                        {" · "}
                        {job.province ?? "Province needed"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {error && (
          <p className="mx-3 mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200" role="alert">
            {error}
          </p>
        )}
        {sourceTruncated && <p className="px-3 py-2 text-sm text-amber-700 dark:text-amber-300">Showing the first matching jobs. Narrow the date or search.</p>}

        <div className="flex min-h-0 flex-1">
          {sidebarOpen ? (
            <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-gray-200 p-3 lg:flex dark:border-gray-800">
              <SidebarBody
                miniMonth={miniMonth}
                anchor={displayAnchor}
                today={today}
                jobDates={jobDates}
                staff={staff}
                freelancers={freelancers}
                staffCounts={staffCounts}
                filters={filters}
                selectedStaff={selectedStaff}
                staffColors={staffColors}
                conflictStaff={conflicts.staff}
                hideWeekends={hideWeekends}
                onHideWeekends={setHideWeekends}
                summary={summary}
                unscheduled={unscheduled}
                mine={mine}
                currentUserId={currentUserId}
                canRepair={canRepair}
                health={healthState}
                report={report}
                pending={pending}
                onMiniMonth={setMiniMonth}
                onPickDate={(date) => go({ date })}
                onStaff={selectStaff}
                onProvince={toggleProvince}
                onStatus={(status) => applyBrowse({ status })}
                onOpenJob={setSelectedId}
                onSync={() => run(() => syncCalendarAction())}
                onOpenHealth={openHealth}
                onPrint={() => window.print()}
              />
            </aside>
          ) : (
            <aside className="hidden w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-gray-200 py-2 lg:flex dark:border-gray-800" aria-label="Compact staff filters">
              <button
                type="button"
                title="All jobs"
                aria-label="All jobs"
                aria-pressed={!filters.staffId}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold ${!filters.staffId ? "bg-siam-blue text-white" : "hover:bg-gray-100 dark:hover:bg-gray-800"}`}
                onClick={() => applyBrowse({ staffId: "" })}
              >
                All
              </button>
              {mine && currentUserId && (
                <button
                  type="button"
                  title="My jobs"
                  aria-label="My jobs"
                  aria-pressed={filters.staffId === currentUserId}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold ${filters.staffId === currentUserId ? "bg-siam-blue text-white" : "hover:bg-gray-100 dark:hover:bg-gray-800"}`}
                  onClick={() => applyBrowse({ staffId: currentUserId })}
                >
                  Me
                </button>
              )}
              <button
                type="button"
                title="Unassigned"
                aria-label="Unassigned"
                aria-pressed={filters.staffId === "tbd"}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold ${filters.staffId === "tbd" ? "bg-siam-blue text-white" : "bg-gray-200 dark:bg-gray-700"}`}
                onClick={() => applyBrowse({ staffId: filters.staffId === "tbd" ? "" : "tbd" })}
              >
                ?
              </button>
              {staff.slice(0, 12).map((person) => {
                const count = staffCounts.get(person.id) ?? 0;
                const active = filters.staffId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    title={`${staffLabel(person)}${count ? ` (${count})` : ""}`}
                    aria-label={`${staffLabel(person)}${count ? `, ${count} appointments` : ""}`}
                    aria-pressed={active}
                    className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-semibold ${active ? "bg-siam-blue text-white" : "bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"}`}
                    onClick={() => applyBrowse({ staffId: active ? "" : person.id })}
                  >
                    {staffLabel(person).slice(0, 1)}
                    {count > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-0.5 text-[9px] font-bold text-gray-900">
                        {count > 9 ? "9+" : count}
                      </span>
                    )}
                  </button>
                );
              })}
            </aside>
          )}

          <div
            ref={scroller}
            className="min-w-0 flex-1 overflow-auto"
            onScroll={() => {
              if (peek) hidePeek(true);
            }}
            aria-busy={navPending}
            onTouchStart={(event) => {
              const point = event.changedTouches[0];
              touch.current = point ? { x: point.clientX, y: point.clientY } : null;
            }}
            onTouchEnd={(event) => {
              if (!touch.current || (displayView === "month" && !showingRange)) return;
              const point = event.changedTouches[0];
              if (!point) return;
              const dx = point.clientX - touch.current.x;
              const dy = point.clientY - touch.current.y;
              if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy)) return;
              const direction = dx < 0 ? 1 : -1;
              if (showingRange) {
                go(stepRange(displaySpan, displayAnchor, displayView, direction));
                return;
              }
              const step = displayView === "week" || displayView === "threeday" ? "day" : displayView;
              go({ date: shiftAnchor(displayAnchor, step, direction) });
            }}
          >
            {navPending && <CalendarSkeleton />}
            {!navPending && stats.total === 0 && (
              // Shown over the empty grid; the grid stays usable for adding appointments.
              <div className="pointer-events-none sticky left-0 top-0 z-20 flex h-0 justify-center overflow-visible px-4" role="status">
                <div className="pointer-events-auto mt-24 flex h-fit items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm shadow-md">
                  {activeFilterCount > 0 || quick !== "all" ? (
                    <>
                      <span className="text-gray-800">No results for these filters.</span>
                      <button type="button" className="font-semibold text-siam-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue" onClick={clearBrowseFilters}>
                        Clear filters
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-gray-800">No appointments in this period.</span>
                      <button type="button" className="font-semibold text-siam-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue" onClick={() => openAppointment(displayAnchor, "09:00")}>
                        New appointment (N)
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            {!navPending && showingRange && (
              <AgendaList
                dates={rangeDates}
                jobsByDate={jobsByDate}
                events={events}
                today={today}
                nowMinutes={nowMinutes}
                onOpen={setSelectedId}
                onOpenEvent={(id) => {
                  setSelectedId(null);
                  setEventEditor({ mode: "edit", id });
                }}
              />
            )}
            {!navPending && !showingRange && displayView === "month" && (
              <MonthGrid
                dates={monthDates}
                monthKey={displayAnchor.slice(0, 7)}
                jobsByDate={jobsByDate}
                events={events}
                today={today}
                selected={displayAnchor}
                onOpenDay={(date) => go({ view: "day", date })}
                onOpenJob={setSelectedId}
                onOpenEvent={(id) => {
                  setSelectedId(null);
                  setEventEditor({ mode: "edit", id });
                }}
                onDrop={handleDrop}
                onAddAppointment={openAppointment}
                dragged={dragged}
              />
            )}
            {!navPending && !showingRange && (displayView === "week" || displayView === "threeday") && (
              <>
                <div className={displayView === "week" ? "hidden md:block" : "block"}>
                  <TimeGrid
                    days={gridDays}
                    jobsByDate={jobsByDate}
                    events={events}
                    today={today}
                    nowMinutes={nowMinutes}
                    onOpen={setSelectedId}
                    onOpenEvent={(id) => {
                      setSelectedId(null);
                      setEventEditor({ mode: "edit", id });
                    }}
                    onOverflow={(date, items) => setOverflowList({ date, items })}
                    onDrop={handleDrop}
                    onAddAppointment={openAppointment}
                    dragged={dragged}
                    onPeek={showPeek}
                    onPeekEnd={hidePeek}
                    onResize={resizeEvent}
                  />
                </div>
                {displayView === "week" && (
                  <div className="md:hidden">
                    <DayStrip days={week} anchor={displayAnchor} today={today} onPick={(date) => go({ date })} />
                    <DaySchedule
                      date={displayAnchor}
                      jobs={jobsOnDateFromIndex(jobsByDate, displayAnchor)}
                      events={eventsOnDate(events, displayAnchor)}
                      today={displayAnchor === today}
                      nowMinutes={nowMinutes}
                      onOpen={setSelectedId}
                      onOpenEvent={(id) => {
                        setSelectedId(null);
                        setEventEditor({ mode: "edit", id });
                      }}
                      onDrop={handleDrop}
                      onAddAppointment={openAppointment}
                      dragged={dragged}
                    />
                  </div>
                )}
              </>
            )}
            {!navPending && !showingRange && displayView === "day" && (
              <DaySchedule
                date={displayAnchor}
                jobs={jobsOnDateFromIndex(jobsByDate, displayAnchor)}
                events={eventsOnDate(events, displayAnchor)}
                today={displayAnchor === today}
                nowMinutes={nowMinutes}
                onOpen={setSelectedId}
                onOpenEvent={(id) => {
                  setSelectedId(null);
                  setEventEditor({ mode: "edit", id });
                }}
                onDrop={handleDrop}
                onAddAppointment={openAppointment}
                dragged={dragged}
                detailed
              />
            )}
            {!navPending && !showingRange && displayView === "agenda" && (
              <AgendaList
                dates={agenda}
                jobsByDate={jobsByDate}
                events={events}
                today={today}
                nowMinutes={nowMinutes}
                onOpen={setSelectedId}
                onOpenEvent={(id) => {
                  setSelectedId(null);
                  setEventEditor({ mode: "edit", id });
                }}
              />
            )}
          </div>
        </div>

        <button
          type="button"
          className="fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.25rem))] right-[max(1.25rem,env(safe-area-inset-right))] z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-siam-blue text-white shadow-lg lg:hidden"
          aria-label="Add appointment"
          onClick={() => openAppointment(displayAnchor, "09:00")}
        >
          <Plus className="h-7 w-7" />
        </button>
      </div>

      {printing && (
        <PrintableView
          view={showingRange ? "agenda" : displayView}
          title={title}
          jobs={jobs}
          events={events}
          days={showingRange ? [] : displayView === "week" ? week : displayView === "threeday" ? threeDays : displayView === "day" ? [displayAnchor] : []}
          monthDates={monthDates}
          monthKey={displayAnchor.slice(0, 7)}
          agenda={showingRange ? rangeDates : agenda}
          today={today}
        />
      )}

      {panel && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40 lg:hidden" role="presentation" onClick={() => setPanel(null)}>
          <div role="dialog" aria-modal="true" aria-label={panel === "filters" ? "Filters" : "Calendar sidebar"} className="max-h-[85vh] w-full overflow-auto rounded-t-2xl bg-white p-4 dark:bg-gray-950" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{panel === "filters" ? "Filters" : "Calendar"}</h2>
              <button type="button" className="inline-flex h-11 w-11 items-center justify-center" aria-label="Close" onClick={() => setPanel(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {panel === "filters" ? (
              <div className="space-y-3">
                <DateRangePicker
                  span={displaySpan}
                  anchor={displayAnchor}
                  today={today}
                  jobDates={jobDates}
                  monthAnchor={pickerMonth}
                  onMonth={setPickerMonth}
                  onApply={(next) => {
                    setPanel(null);
                    go({ from: next.from, to: next.to, date: next.from });
                  }}
                  onClear={() => {
                    setPanel(null);
                    go({ date: displayAnchor, clearRange: true });
                  }}
                />
                <FilterSelect label="Assigned" value={filters.staffId} onChange={(staffId) => applyBrowse({ staffId })}>
                  <option value="">Everyone</option>
                  <option value="tbd">TBD</option>
                  <AssigneeOptions staff={staff} freelancers={freelancers} />
                </FilterSelect>
                <FilterSelect
                  label="Province"
                  value={filters.provinces.length === 1 ? filters.provinces[0] || PROVINCE_NEEDED_TOKEN : ""}
                  onChange={(province) =>
                    applyProvinces(province === PROVINCE_NEEDED_TOKEN ? [""] : province ? [province] : [])
                  }
                >
                  <option value="">All provinces</option>
                  <option value={PROVINCE_NEEDED_TOKEN}>Province needed</option>
                  {provinceOptions().map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </FilterSelect>
                <FilterSelect label="Service" value={filters.serviceId} onChange={(serviceId) => applyBrowse({ serviceId })}>
                  <option value="">All services</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>{service.name}</option>
                  ))}
                </FilterSelect>
                <FilterSelect label="Status" value={filters.status || "all"} onChange={(status) => applyBrowse({ status })}>
                  <option value="all">All statuses</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="tbd">TBD</option>
                </FilterSelect>
                <button type="button" className="h-11 w-full rounded-lg border text-sm font-medium" onClick={() => {
                  clearBrowseFilters();
                  setPanel(null);
                }}>
                  Clear filters
                </button>
              </div>
            ) : (
              <SidebarBody
                miniMonth={miniMonth}
                anchor={displayAnchor}
                today={today}
                jobDates={jobDates}
                staff={staff}
                freelancers={freelancers}
                staffCounts={staffCounts}
                filters={filters}
                selectedStaff={selectedStaff}
                staffColors={staffColors}
                conflictStaff={conflicts.staff}
                hideWeekends={hideWeekends}
                onHideWeekends={setHideWeekends}
                summary={summary}
                unscheduled={unscheduled}
                mine={mine}
                currentUserId={currentUserId}
                canRepair={canRepair}
                health={healthState}
                report={report}
                pending={pending}
                onMiniMonth={setMiniMonth}
                onPickDate={(date) => { setPanel(null); go({ date }); }}
                onStaff={selectStaff}
                onProvince={toggleProvince}
                onStatus={(status) => applyBrowse({ status })}
                onOpenJob={(id) => { setPanel(null); setSelectedId(id); }}
                onSync={() => run(() => syncCalendarAction())}
                onOpenHealth={openHealth}
                onPrint={() => window.print()}
              />
            )}
          </div>
        </div>
      )}

      {overflowList && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOverflowList(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="calendar-overflow-title" className="max-h-[80vh] w-full max-w-md overflow-auto rounded-t-2xl bg-white p-4 shadow-2xl dark:bg-gray-950 md:rounded-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 id="calendar-overflow-title" className="text-lg font-semibold">{dayHeading(overflowList.date)} · overlapping</h2>
              <button type="button" className="inline-flex h-10 w-10 items-center justify-center" aria-label="Close" onClick={() => setOverflowList(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {overflowList.items.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <button
                    type="button"
                    className="block w-full text-left"
                    onClick={() => {
                      setOverflowList(null);
                      if (item.kind === "job") setSelectedId(item.job.caseId);
                      else setEventEditor({ mode: "edit", id: item.event.id });
                    }}
                  >
                    {item.kind === "job" ? <EventCard job={item.job} /> : <ManualEventCard event={item.event} />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {eventEditor && (
        <EventDialog
          key={eventEditor.mode === "create" ? `create-${eventEditor.date}-${eventEditor.time}` : eventEditor.id}
          editor={eventEditor}
          event={eventEditor.mode === "edit" ? mergedEvents.find((item) => item.id === eventEditor.id) ?? null : null}
          staff={staff}
          freelancers={freelancers}
          services={services}
          pending={pending}
          error={error}
          onClose={() => setEventEditor(null)}
          onSave={(input) => {
            setError(null);
            startTransition(async () => {
              const result = await saveManualEventAction(input);
              if (!result.ok || !result.eventId) {
                setError(result.ok ? "Unable to save the event." : result.error);
                return;
              }
              const saved = eventFromDraft(input, result.eventId);
              if (saved) setEventEdits((current) => ({ ...current, [saved.id]: saved }));
              setEventEditor(null);
            });
          }}
          onDelete={(id) => {
            setError(null);
            const previous = eventEditsRef.current[id];
            setEventEdits((current) => ({ ...current, [id]: null }));
            startTransition(async () => {
              const result = await deleteManualEventAction(id);
              if (!result.ok) {
                setEventEdits((current) => {
                  const next = { ...current };
                  if (previous === undefined) delete next[id];
                  else next[id] = previous;
                  return next;
                });
                setError(result.error);
                return;
              }
              setEventEditor(null);
            });
          }}
        />
      )}

      {selected && (
        <JobPopover
          job={selected}
          staff={staff}
          freelancers={freelancers}
          pending={pending}
          error={error}
          onClose={() => setSelectedId(null)}
          onReschedule={(date, time, timeTbd) => requestReschedule(selected.caseId, date, time, timeTbd)}
          onStaff={(staffId) => assignStaff(selected.caseId, staffId)}
          onProvince={(province) => {
            const caseId = selected.caseId;
            const previous = patchesRef.current[caseId];
            setError(null);
            rememberPatch(caseId, { province });
            startTransition(async () => {
              const result = await assignCalendarProvinceAction(caseId, province);
              if (!result.ok) {
                restorePatch(caseId, previous);
                setError(result.error ?? "Unable to update the province.");
              }
            });
          }}
          onStatus={(status) => markStatus(selected.caseId, status)}
        />
      )}

      {move && (
        <ConfirmDialog
          title={`Reschedule ${jobs.find((job) => job.caseId === move.caseId)?.customerName ?? "this job"}?`}
          body={move.label}
          pending={pending}
          onCancel={() => setMove(null)}
          onConfirm={() => requestReschedule(move.caseId, move.date, move.time, move.timeTbd)}
        />
      )}

      {warnings && warningMove && (
        <ConfirmDialog
          title="Scheduling conflict"
          body={warnings
            .map((warning) =>
              warning.kind === "conflict"
                ? `${warning.staffName} already has a job at ${warning.existingTime}${warning.existingProvince ? ` in ${warning.existingProvince}` : ""} (${warning.existingCustomer}).`
                : `Location/travel warning: ${warning.staffName} has another job in ${warning.otherProvince} at ${warning.otherTime}.`
            )
            .join(" ")}
          confirmLabel="Keep anyway"
          pending={pending}
          onCancel={() => {
            setWarnings(null);
            setWarningMove(null);
          }}
          onConfirm={() =>
            requestReschedule(warningMove.caseId, warningMove.date, warningMove.time, warningMove.timeTbd, true, warningMove.undoable)
          }
        />
      )}

      {eventConfirm && (
        <ConfirmDialog
          title={eventConfirm.title}
          body={eventConfirm.body}
          confirmLabel="Save anyway"
          pending={pending}
          onCancel={() => setEventConfirm(null)}
          onConfirm={eventConfirm.run}
        />
      )}

      {peekTarget && (
        <QuickView
          target={peekTarget}
          timeLabel={peekTarget.kind === "job" ? `${shortMonthDay(jobDate(peekTarget.job))}, ${jobTimeRange(peekTarget.job)}` : `${shortMonthDay(bangkokDateInputValue(new Date(peekTarget.event.start)))}, ${eventTimeRange(peekTarget.event)}`}
          statusLabel={peekTarget.kind === "job" ? CASE_STATUS_LABELS[peekTarget.job.status].en : "Manual appointment"}
          conflict={conflicts.keys.has(peekTarget.kind === "job" ? jobKey(peekTarget.job.caseId) : eventKey(peekTarget.event.id))}
          staffChoices={staffChoices}
          pending={pending}
          onPointerEnter={clearPeekTimer}
          onPointerLeave={() => hidePeek()}
          onOpen={() => {
            setPeek(null);
            if (peekTarget.kind === "job") setSelectedId(peekTarget.job.caseId);
            else setEventEditor({ mode: "edit", id: peekTarget.event.id });
          }}
          onReassign={(staffId) => {
            setPeek(null);
            if (peekTarget.kind === "job") assignStaff(peekTarget.job.caseId, staffId);
            else reassignEvent(peekTarget.event.id, staffId);
          }}
          onDone={
            peekTarget.kind === "job" && peekTarget.job.status !== "completed" && canTransitionCaseStatus(peekTarget.job.status, "completed")
              ? () => {
                  setPeek(null);
                  markStatus(peekTarget.job.caseId, "completed");
                }
              : null
          }
        />
      )}

      {toast && <UndoToast toast={toast} onClose={closeToast} />}
    </div>
    </ConflictContext.Provider>
    </StaffColorContext.Provider>
    </ServiceColorContext.Provider>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-[9rem] flex-1 text-sm">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm lg:h-10 dark:border-gray-600 dark:bg-gray-900"
      >
        {children}
      </select>
    </label>
  );
}

function stepRange(
  span: CalendarSpan | null,
  anchor: string,
  view: CalendarViewName,
  direction: -1 | 1
): CalendarNav {
  if (span) {
    const next = shiftCalendarSpan(span, direction);
    if (next) return { from: next.from, to: next.to, date: next.from };
  }
  return { date: shiftAnchor(anchor, view, direction), clearRange: true };
}

function DateRangePicker({
  span,
  anchor,
  today,
  jobDates,
  monthAnchor,
  showMonth = true,
  onMonth,
  onApply,
  onClear,
}: {
  span: CalendarSpan | null;
  anchor: string;
  today: string;
  jobDates: Set<string>;
  monthAnchor: string;
  showMonth?: boolean;
  onMonth: (month: string) => void;
  onApply: (next: CalendarSpan) => void;
  onClear: () => void;
}) {
  const [from, setFrom] = useState(span?.from ?? "");
  const [to, setTo] = useState(span?.to ?? "");
  const [awaitingEnd, setAwaitingEnd] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const field = "mt-1 block h-11 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-600 dark:bg-gray-900";

  useEffect(() => {
    setFrom(span?.from ?? "");
    setTo(span?.to ?? "");
    setAwaitingEnd(false);
    setMessage(null);
  }, [span?.from, span?.to]);

  function choose(date: string) {
    if (!awaitingEnd || !from) {
      setFrom(date);
      setTo("");
      setAwaitingEnd(true);
      setMessage("Now choose the end date. Choose this day again for a single day.");
      return;
    }
    const start = date < from ? date : from;
    const end = date < from ? from : date;
    setFrom(start);
    setTo(end);
    setAwaitingEnd(false);
    const resolved = resolveCalendarSpan(start, end);
    if (!resolved.ok || !resolved.span) {
      setMessage(resolved.ok ? "Choose both a start date and an end date." : resolved.message);
      return;
    }
    setMessage(null);
    onApply(resolved.span);
  }

  function applyTyped() {
    const resolved = resolveCalendarSpan(from, to);
    if (!resolved.ok) {
      setMessage(resolved.message);
      return;
    }
    if (!resolved.span) {
      setMessage("Choose both a start date and an end date.");
      return;
    }
    setMessage(null);
    onApply(resolved.span);
  }

  return (
    <div className={showMonth ? "space-y-2" : "flex flex-wrap items-end gap-2"}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
          From
          <input
            className={field}
            type="date"
            value={from}
            aria-label="Range start"
            onChange={(event) => {
              setFrom(event.target.value);
              setAwaitingEnd(false);
              setMessage(null);
            }}
          />
        </label>
        <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
          To
          <input
            className={field}
            type="date"
            value={to}
            aria-label="Range end"
            onChange={(event) => {
              setTo(event.target.value);
              setAwaitingEnd(false);
              setMessage(null);
            }}
          />
        </label>
        <button type="button" className="h-11 rounded-lg bg-siam-blue px-3 text-sm font-semibold text-white" onClick={applyTyped}>
          Apply
        </button>
        {(span || from || to) && (
          <button
            type="button"
            className="h-11 rounded-lg px-2 text-sm font-medium text-siam-blue"
            onClick={() => {
              setFrom("");
              setTo("");
              setAwaitingEnd(false);
              setMessage(null);
              if (span) onClear();
            }}
          >
            Clear
          </button>
        )}
      </div>
      {message && <p className="w-full text-xs text-amber-800 dark:text-amber-200" role="status">{message}</p>}
      {showMonth && (
        <>
          <p className="text-xs text-gray-500">Click the start date, then the end date.</p>
          <MiniMonth
            monthAnchor={monthAnchor}
            selected={anchor}
            today={today}
            jobDates={jobDates}
            rangeFrom={from}
            rangeTo={to || from}
            onPrev={() => onMonth(shiftAnchor(monthAnchor, "month", -1))}
            onNext={() => onMonth(shiftAnchor(monthAnchor, "month", 1))}
            onPick={choose}
          />
        </>
      )}
    </div>
  );
}

function MiniMonth({
  monthAnchor,
  selected,
  today,
  jobDates,
  rangeFrom = "",
  rangeTo = "",
  onPrev,
  onNext,
  onPick,
}: {
  monthAnchor: string;
  selected: string;
  today: string;
  jobDates: Set<string>;
  rangeFrom?: string;
  rangeTo?: string;
  onPrev: () => void;
  onNext: () => void;
  onPick: (date: string) => void;
}) {
  const dates = monthGridDates(monthAnchor);
  const monthKey = monthAnchor.slice(0, 7);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Previous month" onClick={onPrev}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold">{monthTitle(monthAnchor)}</p>
        <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Next month" onClick={onNext}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-gray-500">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1">{day.slice(0, 1)}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dates.map((date) => {
          const outside = !date.startsWith(monthKey);
          const isToday = date === today;
          const isSelected = date === selected;
          const inRange = Boolean(rangeFrom && rangeTo && date >= rangeFrom && date <= rangeTo);
          const edge = date === rangeFrom || date === rangeTo;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onPick(date)}
              aria-pressed={inRange || undefined}
              className={`flex h-8 flex-col items-center justify-center rounded-full text-xs ${outside ? "text-gray-400" : ""} ${inRange ? "bg-blue-100 dark:bg-blue-950" : ""} ${edge ? "ring-2 ring-siam-blue" : ""} ${isSelected && !isToday && !inRange ? "bg-gray-200 dark:bg-gray-700" : ""}`}
            >
              <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${isToday ? "bg-siam-blue font-semibold text-white" : ""}`}>
                {Number(date.slice(-2))}
              </span>
              {jobDates.has(date) && <span className="mt-0.5 h-1 w-1 rounded-full bg-siam-blue" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SidebarBody(props: {
  miniMonth: string;
  anchor: string;
  today: string;
  jobDates: Set<string>;
  staff: StaffOption[];
  freelancers: StaffOption[];
  staffCounts: Map<string, number>;
  filters: CalendarFilters;
  selectedStaff: string[];
  staffColors: ReadonlyMap<string, string>;
  conflictStaff: ReadonlySet<string>;
  hideWeekends: boolean;
  onHideWeekends: (hide: boolean) => void;
  summary: Summary;
  unscheduled: CalendarJobRecord[];
  mine: boolean;
  currentUserId: string | null;
  canRepair: boolean;
  health: Health;
  report: string | null;
  pending: boolean;
  onMiniMonth: (month: string) => void;
  onPickDate: (date: string) => void;
  onStaff: (staffId: string, additive: boolean) => void;
  onProvince: (name: string) => void;
  onStatus: (status: string) => void;
  onOpenJob: (id: string) => void;
  onSync: () => void;
  onOpenHealth: () => void;
  onPrint: () => void;
}) {
  return (
    <div className="space-y-4">
      <MiniMonth
        monthAnchor={props.miniMonth}
        selected={props.anchor}
        today={props.today}
        jobDates={props.jobDates}
        onPrev={() => props.onMiniMonth(shiftAnchor(props.miniMonth, "month", -1))}
        onNext={() => props.onMiniMonth(shiftAnchor(props.miniMonth, "month", 1))}
        onPick={props.onPickDate}
      />
      <label className="flex h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-900">
        <span>Hide weekends</span>
        <input
          type="checkbox"
          role="switch"
          className="h-4 w-4 accent-siam-blue"
          checked={props.hideWeekends}
          onChange={(event) => props.onHideWeekends(event.target.checked)}
        />
      </label>
      <div className="space-y-1">
        <button
          type="button"
          aria-pressed={!props.selectedStaff.length && props.filters.status === "all"}
          className={`flex h-10 w-full items-center rounded-lg px-2 text-left text-sm ${!props.selectedStaff.length ? "bg-gray-100 font-semibold dark:bg-gray-800" : "hover:bg-gray-50 dark:hover:bg-gray-900"}`}
          onClick={() => props.onStaff("", false)}
        >
          All jobs
        </button>
        {props.mine && props.currentUserId && (
          <button
            type="button"
            aria-pressed={props.filters.staffId === props.currentUserId}
            className={`flex h-10 w-full items-center rounded-lg px-2 text-left text-sm ${props.filters.staffId === props.currentUserId ? "bg-gray-100 font-semibold dark:bg-gray-800" : "hover:bg-gray-50 dark:hover:bg-gray-900"}`}
            onClick={() => props.onStaff(props.currentUserId!, false)}
          >
            My jobs
            {props.staffCounts.get(props.currentUserId) ? (
              <span className="ml-auto text-xs text-gray-500">{props.staffCounts.get(props.currentUserId)}</span>
            ) : null}
          </button>
        )}
      </div>
      <div>
        <div className="flex items-center justify-between px-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Staff</h2>
          {/* Moved here from the toolbar so the toolbar keeps to one row. */}
          <Link href="/staff-calendar" className="text-xs font-medium text-siam-blue hover:underline">
            Staff calendar
          </Link>
        </div>
        <p className="hidden px-2 text-[11px] text-gray-600 lg:block">Shift-click to pick several.</p>
        <ul className="mt-1">
          <li>
              <button type="button" className={`flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${props.selectedStaff.includes("tbd") ? "bg-gray-100 font-semibold dark:bg-gray-800" : "hover:bg-gray-50 dark:hover:bg-gray-900"}`} aria-pressed={props.selectedStaff.includes("tbd")} onClick={(event) => props.onStaff(props.selectedStaff.length === 1 && props.selectedStaff[0] === "tbd" && !event.shiftKey ? "" : "tbd", event.shiftKey)}>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white" style={{ backgroundColor: UNASSIGNED_ACCENT }}>?</span>
              <span className="flex-1">TBD</span>
              {(props.staffCounts.get("tbd") ?? 0) > 0 && <span className="text-xs text-gray-500">{props.staffCounts.get("tbd")}</span>}
            </button>
          </li>
          {props.staff.map((person) => (
            <PersonFilter key={person.id} person={person} active={props.selectedStaff.includes(person.id)} only={props.selectedStaff.length === 1} color={props.staffColors.get(person.id)} conflict={props.conflictStaff.has(person.id)} count={props.staffCounts.get(person.id) ?? 0} onStaff={props.onStaff} />
          ))}
        </ul>
      </div>
      {props.freelancers.length > 0 && (
        <div>
          <h2 className="px-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Freelancers</h2>
          <ul className="mt-1 max-h-48 overflow-auto">
            {props.freelancers.map((person) => (
              <PersonFilter key={person.id} person={person} active={props.selectedStaff.includes(person.id)} only={props.selectedStaff.length === 1} color={props.staffColors.get(person.id)} conflict={props.conflictStaff.has(person.id)} count={props.staffCounts.get(person.id) ?? 0} onStaff={props.onStaff} />
            ))}
          </ul>
        </div>
      )}
      <div>
        <h2 className="px-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Provinces</h2>
        <ul className="mt-1 max-h-40 overflow-auto">
          {props.summary.provinces.map((item) => {
            const needed = item.name === "Province needed";
            const active = needed ? props.filters.provinces.includes("") : props.filters.provinces.includes(item.name);
            return (
            <li key={item.name}>
              <button type="button" aria-pressed={active} className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-900" onClick={() => props.onProvince(needed ? PROVINCE_NEEDED_TOKEN : item.name)}>
                <span className="h-3.5 w-3.5 shrink-0 rounded-sm border-2" style={{ background: item.color, borderColor: item.accent }} />
                {item.name} ({item.count})
              </button>
            </li>
            );
          })}
        </ul>
        <details className="mt-1">
          <summary className="cursor-pointer px-2 text-sm text-siam-blue">All provinces</summary>
          <ul className="mt-1 max-h-48 overflow-auto">
            {provinceOptions().map((name) => {
              const style = provinceStyle(name);
              const active = props.filters.provinces.includes(name);
              return (
                <li key={name}>
                  <button type="button" aria-pressed={active} className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-900" onClick={() => props.onProvince(name)}>
                    <span className="h-3.5 w-3.5 shrink-0 rounded-sm border-2" style={{ background: style.color, borderColor: style.accent }} />
                    {name}
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      </div>
      <button type="button" className="h-10 w-full rounded-lg border text-sm" onClick={() => props.onStatus(props.filters.status === "completed" ? "all" : "completed")}>Completed</button>
      <section>
        <h2 className="px-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Unscheduled — {props.unscheduled.length === 40 ? "40+" : props.unscheduled.length}
        </h2>
        {props.unscheduled.length === 0 ? (
          <p className="px-2 py-2 text-sm text-gray-500">Every job in this list has a date.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {props.unscheduled.slice(0, 8).map((job) => (
              <li
                key={job.caseId}
                draggable
                onDragStart={(event) => writeDrag(event.dataTransfer, { kind: "job", id: job.caseId })}
                className="cursor-grab rounded-lg border px-2 py-1 active:cursor-grabbing"
                style={provinceChipStyle(job.province)}
              >
                <p className="text-sm font-medium">{job.customerName}</p>
                <p className="text-xs font-semibold">{job.province ?? "Province needed"}</p>
                <p className="text-xs opacity-80">{job.serviceName}</p>
                <button type="button" className="mt-1 text-sm font-semibold underline" onClick={() => props.onOpenJob(job.caseId)}>
                  Schedule
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <button type="button" className="h-10 w-full rounded-lg border text-sm" onClick={props.onPrint}>Print this view</button>
      {props.canRepair && (
        <details onToggle={(event) => { if (event.currentTarget.open) props.onOpenHealth(); }}>
          <summary className="cursor-pointer text-sm font-medium">Calendar health</summary>
          {props.health ? (
            <dl className="mt-2 space-y-1 text-xs text-gray-600 dark:text-gray-300">
              <div>Scheduled jobs: {props.health.scheduled}</div>
              <div>Calendar events: {props.health.linked}</div>
              <div>Missing calendar events: {props.health.missing}</div>
              <div>Duplicate calendar events: {props.health.duplicates}</div>
              <div>Unscheduled confirmed jobs: {props.health.unscheduled}</div>
            </dl>
          ) : (
            <p className="mt-2 text-xs text-gray-500">Loading calendar health…</p>
          )}
          {props.report && <p className="mt-2 text-xs">{props.report}</p>}
          <button type="button" disabled={props.pending} className="mt-2 h-10 w-full rounded-lg bg-siam-blue text-sm font-semibold text-white disabled:opacity-60" onClick={props.onSync}>
            {props.pending ? "Syncing…" : "Sync existing jobs"}
          </button>
        </details>
      )}
    </div>
  );
}

type CardLines = 1 | 2 | 3 | 4;
type CardBorder = "solid" | "dashed" | "dotted";

/**
 * One layout for every card on the calendar:
 *   line 1  time range + client name (bold)
 *   line 2  service
 *   line 3  staff initial + province tag
 * Lines drop from the bottom as `lines` shrinks. Tall cards (`lines` 4) put the
 * time on its own line and let the name wrap to two lines, so narrow columns
 * cut off less text. Colour = service; border =
 * kind (solid job, dashed manual appointment, dotted time TBD); corner badge =
 * status. All text is CARD_TEXT / CARD_SUBTEXT on the tint (WCAG AA).
 */
function CardShell({
  swatch,
  border,
  lines,
  compact,
  time,
  name,
  subtitle,
  staffName,
  province,
  badge,
  statusLabel,
  struck = false,
  title,
  staffColor,
  conflict = false,
}: {
  swatch: Swatch;
  border: CardBorder;
  lines: CardLines;
  compact: boolean;
  time: string;
  name: string;
  subtitle: string;
  staffName: string | null;
  province: string | null;
  badge: string | null;
  statusLabel: string | null;
  struck?: boolean;
  title: string;
  staffColor?: string;
  conflict?: boolean;
}) {
  const initial = staffInitial(staffName);
  return (
    <span
      className={`relative block h-full overflow-hidden rounded-md text-left ${conflict ? "ring-2 ring-inset ring-red-600" : ""} ${compact ? "px-1.5 py-0.5 text-xs leading-4" : "px-2 py-1 text-sm leading-5"}`}
      style={{
        backgroundColor: swatch.tint,
        color: CARD_TEXT,
        borderColor: swatch.accent,
        borderStyle: border,
        borderLeftStyle: "solid",
        borderWidth: border === "solid" ? "1px 1px 1px 4px" : "2px 2px 2px 4px",
      }}
      title={title}
    >
      {badge && (
        <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/[.12] px-0.5 text-[10px] font-bold leading-none" aria-hidden>
          {badge}
        </span>
      )}
      {statusLabel && <span className="sr-only">{statusLabel}</span>}
      {conflict && <span className="sr-only">Double-booked</span>}
      {lines >= 4 ? (
        <>
          <span className={`line-clamp-2 font-medium ${badge ? "pr-4" : ""}`}>{time}</span>
          <span className={`line-clamp-2 break-words font-bold ${struck ? "line-through" : ""}`}>{name}</span>
        </>
      ) : (
        <span className={`block truncate ${badge ? "pr-4" : ""} ${struck ? "line-through" : ""}`}>
          <span className="font-medium">{time}</span> <span className="font-bold">{name}</span>
        </span>
      )}
      {lines >= 2 && (
        <span className="block truncate" style={{ color: CARD_SUBTEXT }}>
          {subtitle}
        </span>
      )}
      {lines >= 3 && (
        <span className="mt-0.5 flex min-w-0 items-center gap-1">
          <span
            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold leading-none text-white"
            style={{ backgroundColor: initial ? staffColor ?? "#334155" : UNASSIGNED_ACCENT }}
            title={initial ? staffName ?? undefined : "Unassigned"}
          >
            {initial ?? "?"}
          </span>
          {province && (
            <span className="min-w-0 truncate rounded bg-white/80 px-1 text-[11px] leading-4 text-gray-800 ring-1 ring-black/10">
              {province}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

function AllDayChip({ job }: { job: CalendarJobRecord }) {
  const swatch = useJobSwatch(job);
  const extras = useCardExtras(jobKey(job.caseId), job.staffId);
  return (
    <CardShell
      {...extras}
      swatch={swatch}
      border={job.allDay || !job.start ? "dotted" : "solid"}
      lines={1}
      compact
      time={job.start ? clockLabel(job.start, job.allDay) : "TBD"}
      name={job.customerName}
      subtitle={job.serviceName}
      staffName={job.staffName}
      province={job.province ?? "Province needed"}
      badge={null}
      statusLabel={calendarStatusMarker(job.status, job.allDay).label}
      struck={job.status === "cancelled"}
      title={eventLabel(job)}
    />
  );
}

function ManualEventChip({ event }: { event: ManualCalendarEvent }) {
  const swatch = useEventSwatch(event);
  const extras = useCardExtras(eventKey(event.id), event.staffId);
  return (
    <CardShell
      {...extras}
      swatch={swatch}
      border="dashed"
      lines={1}
      compact
      time={eventTimeRange(event)}
      name={event.title}
      subtitle={eventSubtitle(event)}
      staffName={event.staffName}
      province={event.province}
      badge={null}
      statusLabel={null}
      title={eventAria(event)}
    />
  );
}

function ManualEventCard({ event, lines = 3, compact = false }: { event: ManualCalendarEvent; lines?: CardLines; compact?: boolean }) {
  const swatch = useEventSwatch(event);
  const extras = useCardExtras(eventKey(event.id), event.staffId);
  return (
    <CardShell
      {...extras}
      swatch={swatch}
      border="dashed"
      lines={lines}
      compact={compact}
      time={eventTimeRange(event)}
      name={event.title}
      subtitle={eventSubtitle(event)}
      staffName={event.staffName}
      province={event.province}
      badge={null}
      statusLabel="Manual appointment"
      title={eventAria(event)}
    />
  );
}

function PersonFilter({
  person,
  active,
  only,
  color,
  conflict,
  count = 0,
  onStaff,
}: {
  person: StaffOption;
  active: boolean;
  /** This person is the only one selected, so a plain click clears the filter. */
  only: boolean;
  color?: string;
  conflict: boolean;
  count?: number;
  onStaff: (staffId: string, additive: boolean) => void;
}) {
  const overloaded = count >= 6;
  return (
    <li>
      <button
        type="button"
        className={`flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${active ? "bg-gray-100 font-semibold dark:bg-gray-800" : "hover:bg-gray-50 dark:hover:bg-gray-900"}`}
        aria-pressed={active}
        onClick={(event) => onStaff(active && only && !event.shiftKey ? "" : person.id, event.shiftKey)}
      >
        {/* Same colour as this person's initial badge on cards. */}
        <span
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ${overloaded ? "ring-2 ring-amber-400" : ""}`}
          style={{ backgroundColor: color ?? "#334155" }}
        >
          {staffLabel(person).slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1 truncate">{staffLabel(person)}</span>
        {conflict && (
          <span className="shrink-0 rounded bg-red-600 px-1 text-[10px] font-bold text-white" title="Double-booked in the loaded dates">
            Double-booked
          </span>
        )}
        {count > 0 && (
          <span className={`text-xs tabular-nums ${overloaded ? "font-semibold text-amber-700" : "text-gray-500"}`} aria-label={`${count} appointments`}>
            {count}
          </span>
        )}
      </button>
    </li>
  );
}

function EventDialog({
  editor,
  event,
  staff,
  freelancers,
  services,
  pending,
  error,
  onClose,
  onSave,
  onDelete,
}: {
  editor: EventEditor;
  event: ManualCalendarEvent | null;
  staff: StaffOption[];
  freelancers: StaffOption[];
  services: ServiceOption[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: {
    id?: string | null;
    title: string;
    description: string;
    date: string;
    time: string;
    endDate: string;
    endTime: string;
    allDay: boolean;
    type: string;
    color: string;
    staffId: string | null;
    location: string;
    province: string;
    serviceId: string;
    otherServiceName: string;
  }) => void;
  onDelete: (id: string) => void;
}) {
  const creating = editor.mode === "create";
  const startDate = creating ? editor.date : event ? bangkokDateInputValue(new Date(event.start)) : "";
  const startTime = creating ? editor.time : event && !event.allDay ? bangkokTimeInputValue(new Date(event.start)) : "09:00";
  const createdEnd = creating ? (editor.endTime ? { time: editor.endTime, dateShift: false } : hourAfter(editor.time)) : null;
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [date, setDate] = useState(startDate);
  const [time, setTime] = useState(startTime);
  const [finishDate, setFinishDate] = useState(
    creating ? (createdEnd?.dateShift ? nextCalendarDate(editor.date) : editor.date) : event ? inclusiveEventEnd(event) : startDate
  );
  const [finishTime, setFinishTime] = useState(createdEnd?.time ?? (event && !event.allDay ? bangkokTimeInputValue(new Date(event.end)) : "10:00"));
  const [type, setType] = useState(event?.type ?? "appointment");
  const [color, setColor] = useState(event?.color ?? "");
  const [staffId, setStaffId] = useState(event?.staffId ?? (creating ? editor.staffId ?? "" : ""));
  const [location, setLocation] = useState(event?.location ?? "");
  const [province, setProvince] = useState(event?.province ?? (creating ? editor.province ?? "" : ""));
  const [serviceId, setServiceId] = useState(event?.serviceId ?? (event?.otherServiceName ? "other" : ""));
  const [otherServiceName, setOtherServiceName] = useState(event?.otherServiceName ?? "");
  const provinceTouched = useRef(Boolean(event?.province || (creating && editor.province)));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fieldClass = "mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base dark:border-gray-600 dark:bg-gray-900";

  if (!creating && !event) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-start md:justify-center md:p-8" role="presentation" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-labelledby="manual-event-missing" className="w-full rounded-t-2xl bg-white p-4 dark:bg-gray-950 md:max-w-md md:rounded-2xl" onClick={(click) => click.stopPropagation()}>
          <h2 id="manual-event-missing" className="text-lg font-semibold">Event not on this page</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Open the date of the event, then edit it from the calendar.</p>
          <button type="button" className="mt-4 h-11 rounded-lg border px-4 text-sm font-medium" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-start md:justify-center md:p-8" role="presentation" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-event-title"
        className="max-h-[90vh] w-full overflow-auto rounded-t-2xl bg-white p-4 shadow-2xl dark:bg-gray-950 md:max-w-md md:rounded-2xl md:border md:border-gray-200 dark:md:border-gray-700"
        onClick={(click) => click.stopPropagation()}
        onSubmit={(submit) => {
          submit.preventDefault();
          onSave({
            id: creating ? null : event?.id,
            title,
            description,
            date,
            time: allDay ? "00:00" : time,
            endDate: finishDate,
            endTime: allDay ? "00:00" : finishTime,
            allDay,
            type,
            color,
            staffId: staffId || null,
            location,
            province,
            serviceId,
            otherServiceName,
          });
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="manual-event-title" className="text-lg font-semibold">{creating ? "Add appointment" : "Edit appointment"}</h2>
            <p className="text-sm text-gray-500">Job type, location, and province are the same as on a job.</p>
          </div>
          <button type="button" className="inline-flex h-11 w-11 items-center justify-center" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
        <label className="mt-3 block text-sm font-medium">
          Title
          <input className={fieldClass} value={title} onChange={(change) => setTitle(change.target.value)} required maxLength={200} />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Job type
          <select className={fieldClass} value={serviceId} onChange={(change) => setServiceId(change.target.value)}>
            <option value="">Select a service</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>{service.name}</option>
            ))}
            <option value="other">Other</option>
          </select>
        </label>
        {serviceId === "other" && (
          <label className="mt-3 block text-sm font-medium">
            Other job type
            <input
              className={fieldClass}
              value={otherServiceName}
              maxLength={200}
              required
              onChange={(change) => setOtherServiceName(change.target.value)}
            />
          </label>
        )}
        <label className="mt-3 block text-sm font-medium">
          Location
          <input
            className={fieldClass}
            value={location}
            maxLength={500}
            placeholder="Bangkok, DLT, customer home…"
            onChange={(change) => {
              const next = change.target.value;
              setLocation(next);
              if (!provinceTouched.current) {
                const detected = detectProvince(next);
                if (detected) setProvince(detected);
              }
            }}
          />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Province
          <select
            className={fieldClass}
            value={province}
            onChange={(change) => {
              provinceTouched.current = true;
              setProvince(change.target.value);
            }}
          >
            <option value="">Select province</option>
            {provinceOptions().map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        {province && (
          <button
            type="button"
            className="mt-1 text-sm text-gray-600"
            onClick={() => {
              provinceTouched.current = true;
              setProvince("");
            }}
          >
            Clear province
          </button>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allDay} onChange={(change) => setAllDay(change.target.checked)} />
          All day
        </label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            Start date
            <input className={fieldClass} type="date" value={date} onChange={(change) => setDate(change.target.value)} required />
          </label>
          {!allDay && (
            <label className="text-sm font-medium">
              Start time
              <input className={fieldClass} type="time" value={time} onChange={(change) => setTime(change.target.value)} required />
            </label>
          )}
          <label className="text-sm font-medium">
            End date
            <input className={fieldClass} type="date" value={finishDate} onChange={(change) => setFinishDate(change.target.value)} required />
          </label>
          {!allDay && (
            <label className="text-sm font-medium">
              End time
              <input className={fieldClass} type="time" value={finishTime} onChange={(change) => setFinishTime(change.target.value)} required />
            </label>
          )}
        </div>
        <label className="mt-3 block text-sm font-medium">
          Type
          <select className={fieldClass} value={type} onChange={(change) => setType(change.target.value as ManualCalendarEvent["type"])}>
            {MANUAL_EVENT_TYPES.map((item) => (
              <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm font-medium">
          Colour
          <select className={fieldClass} value={color} onChange={(change) => setColor(change.target.value)}>
            <option value="">From type</option>
            {MANUAL_EVENT_COLORS.map((item) => (
              <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm font-medium">
          Assigned
          <select className={fieldClass} value={staffId} onChange={(change) => setStaffId(change.target.value)}>
            <option value="">None</option>
            <AssigneeOptions staff={staff} freelancers={freelancers} />
          </select>
        </label>
        <label className="mt-3 block text-sm font-medium">
          Notes
          <textarea className={`${fieldClass} h-24 py-2`} value={description} onChange={(change) => setDescription(change.target.value)} maxLength={2000} />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className="h-11 rounded-lg bg-siam-blue px-4 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Saving…" : creating ? "Add appointment" : "Save"}
          </button>
          {!creating && event && !confirmDelete && (
            <button type="button" className="h-11 rounded-lg border border-red-300 px-4 text-sm font-medium text-red-700" onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
          {!creating && event && confirmDelete && (
            <button type="button" disabled={pending} className="h-11 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-60" onClick={() => onDelete(event.id)}>
              {pending ? "Deleting…" : "Delete this appointment"}
            </button>
          )}
          {creating && (
            <Link href={createHref(date, allDay ? "09:00" : time)} className="inline-flex h-11 items-center px-2 text-sm font-medium text-siam-blue">
              Create a job instead
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}

function inclusiveEventEnd(event: ManualCalendarEvent) {
  if (event.allDay) return bangkokDateInputValue(new Date(new Date(event.end).getTime() - 60_000));
  return bangkokDateInputValue(new Date(event.end));
}

function hourAfter(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return { dateShift: false, time: "10:00" };
  if (hour >= 23) return { dateShift: true, time: `00:${String(minute).padStart(2, "0")}` };
  return { dateShift: false, time: `${String(hour + 1).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}

const EventCard = memo(function EventCard({
  job,
  lines = 3,
  compact = false,
}: {
  job: CalendarJobRecord;
  lines?: CardLines;
  compact?: boolean;
}) {
  const swatch = useJobSwatch(job);
  const extras = useCardExtras(jobKey(job.caseId), job.staffId);
  const marker = calendarStatusMarker(job.status, job.allDay);
  const timeTbd = job.allDay || !job.start;
  return (
    <CardShell
      {...extras}
      swatch={swatch}
      border={timeTbd ? "dotted" : "solid"}
      lines={lines}
      compact={compact}
      time={jobTimeRange(job)}
      name={job.customerName}
      subtitle={job.serviceName}
      staffName={job.staffName}
      province={job.province ?? "Province needed"}
      badge={timeTbd ? null : marker.badge}
      statusLabel={marker.label}
      struck={job.status === "cancelled"}
      title={eventLabel(job)}
    />
  );
});

/** How many card lines fit in a timed card of `height` px (compact text, 16px lines). */
function linesForHeight(height: number): CardLines {
  if (height >= 90) return 4;
  if (height >= 54) return 3;
  if (height >= 38) return 2;
  return 1;
}

function MonthGrid({
  dates,
  monthKey,
  jobsByDate,
  events,
  today,
  selected,
  onOpenDay,
  onOpenJob,
  onOpenEvent,
  onDrop,
  onAddAppointment,
  dragged,
}: {
  dates: string[];
  monthKey: string;
  jobsByDate: Map<string, CalendarJobRecord[]>;
  events: ManualCalendarEvent[];
  today: string;
  selected: string;
  onOpenDay: (date: string) => void;
  onOpenJob: (id: string) => void;
  onOpenEvent: (id: string) => void;
  onDrop: (payload: DragPayload, date: string, time: DropTime) => void;
  onAddAppointment: (date: string, time: string) => void;
  dragged: { current: boolean };
}) {
  return (
    <div className="min-w-[20rem]">
      <div className="grid grid-cols-7 border-b border-gray-200 text-center text-xs font-medium text-gray-500 dark:border-gray-800">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-2">{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dates.map((date) => {
          const dayJobs = jobsOnDateFromIndex(jobsByDate, date);
          const dayEvents = eventsOnDate(events, date);
          const outside = !date.startsWith(monthKey);
          const shown = dayJobs.slice(0, 2);
          const shownEvents = dayEvents.slice(0, Math.max(0, 2 - shown.length));
          const hidden = dayJobs.length + dayEvents.length - shown.length - shownEvents.length;
          const provinces = [...new Map(dayJobs.map((job) => [job.province ?? "Province needed", provinceStyle(job.province).accent])).entries()];
          return (
            <div
              key={date}
              className={`min-h-24 border-b border-r border-gray-200 p-1 dark:border-gray-800 md:min-h-32 ${date === today ? "bg-sky-50/70 dark:bg-sky-950/30" : ""} ${outside ? "bg-gray-50/80 dark:bg-gray-900/40" : ""}`}
              {...dropHandlers(date, "keep", onDrop)}
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (target.closest("[data-event], [data-daynum], [data-more]")) return;
                onAddAppointment(date, "09:00");
              }}
            >
              <button
                type="button"
                data-daynum
                className="mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs"
                onClick={() => onOpenDay(date)}
              >
                <span className={`${date === today ? "inline-flex h-6 w-6 items-center justify-center rounded-full bg-siam-blue font-semibold text-white" : ""} ${date === selected && date !== today ? "font-semibold underline" : ""} ${outside ? "text-gray-400" : ""}`}>
                  {Number(date.slice(-2))}
                </span>
              </button>
              {dayJobs.length > 0 && (
                <button type="button" data-more className="block px-0.5 text-left text-[10px] font-semibold text-gray-700 dark:text-gray-200" onClick={() => onOpenDay(date)}>
                  {dayJobs.length} {dayJobs.length === 1 ? "job" : "jobs"}
                </button>
              )}
              {provinces.length > 0 && (
                <div className="mt-0.5 flex gap-0.5 px-0.5" aria-label={provinces.map(([name]) => name).join(", ")}>
                  {provinces.slice(0, 4).map(([name, accent]) => (
                    <span key={name} className="h-2 flex-1 rounded-sm" style={{ background: accent }} title={name} />
                  ))}
                </div>
              )}
              <div className="mt-0.5 space-y-0.5">
                {shown.map((job) => (
                  <button
                    key={job.caseId}
                    type="button"
                    draggable
                    data-event
                    className="block w-full cursor-grab active:cursor-grabbing"
                    aria-label={eventLabel(job)}
                    {...dropHandlers(date, "keep", onDrop)}
                    onDragStart={(event) => {
                      dragged.current = true;
                      writeDrag(event.dataTransfer, { kind: "job", id: job.caseId });
                    }}
                    onClick={() => {
                      if (dragged.current) {
                        dragged.current = false;
                        return;
                      }
                      onOpenJob(job.caseId);
                    }}
                  >
                    <EventCard job={job} lines={1} compact />
                  </button>
                ))}
                {shownEvents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    draggable
                    data-event
                    className="block w-full cursor-grab active:cursor-grabbing"
                    aria-label={eventAria(item)}
                    {...dropHandlers(date, "keep", onDrop)}
                    onDragStart={(event) => {
                      dragged.current = true;
                      writeDrag(event.dataTransfer, { kind: "event", id: item.id });
                    }}
                    onClick={() => {
                      if (dragged.current) {
                        dragged.current = false;
                        return;
                      }
                      onOpenEvent(item.id);
                    }}
                  >
                    <ManualEventCard event={item} lines={1} compact />
                  </button>
                ))}
                {hidden > 0 && (
                  <button type="button" data-more className="px-1 text-left text-[11px] font-medium text-gray-600 dark:text-gray-300" onClick={() => onOpenDay(date)}>
                    + {hidden} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayStrip({ days, anchor, today, onPick }: { days: string[]; anchor: string; today: string; onPick: (date: string) => void }) {
  return (
    <div className="grid grid-cols-7 border-b border-gray-200 dark:border-gray-800">
      {days.map((date) => {
        const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", weekday: "short" }).format(new Date(`${date}T12:00:00+07:00`));
        return (
          <button key={date} type="button" className="flex flex-col items-center py-2" onClick={() => onPick(date)} aria-current={date === anchor ? "date" : undefined}>
            <span className="text-[11px] text-gray-500">{label}</span>
            <span className={`mt-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm ${date === today ? "bg-siam-blue font-semibold text-white" : ""} ${date === anchor && date !== today ? "bg-gray-200 font-semibold dark:bg-gray-700" : ""}`}>
              {Number(date.slice(-2))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TimeGrid({
  days,
  jobsByDate,
  events,
  today,
  nowMinutes,
  onOpen,
  onOpenEvent,
  onOverflow,
  onDrop,
  onAddAppointment,
  dragged,
  onPeek,
  onPeekEnd,
  onResize,
}: {
  days: string[];
  jobsByDate: Map<string, CalendarJobRecord[]>;
  events: ManualCalendarEvent[];
  today: string;
  nowMinutes: number;
  onOpen: (id: string) => void;
  onOpenEvent: (id: string) => void;
  onOverflow: (date: string, items: DraftBlock[]) => void;
  onDrop: (payload: DragPayload, date: string, time: DropTime) => void;
  onAddAppointment: (date: string, time: string, endTime?: string) => void;
  dragged: { current: boolean };
  onPeek: (kind: "job" | "event", id: string, element: HTMLElement, immediate: boolean) => void;
  onPeekEnd: (immediate?: boolean) => void;
  onResize: (id: string, date: string, endMinutes: number) => void;
}) {
  const showNow = days.includes(today) && nowMinutes >= CALENDAR_START_HOUR * 60 && nowMinutes <= (CALENDAR_END_HOUR + 1) * 60;
  // Width of one day column, so overlapping cards only go side by side while
  // each stays readable (see gridLayout.ts).
  const columnRef = useRef<HTMLDivElement | null>(null);
  const [columnWidth, setColumnWidth] = useState(160);
  useEffect(() => {
    const node = columnRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setColumnWidth(Math.round(width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [days.length]);
  // Pointer → time on a 15-minute grid. `grab` is how far below a card's top
  // the pointer picked it up, so a dropped card lands where it was drawn.
  const body = useRef<HTMLDivElement | null>(null);
  const grab = useRef(0);
  // "round" for a card edge (nearest quarter); "floor" for the quarter the pointer is in.
  const minuteAt = useCallback((clientY: number, offset = 0, mode: "round" | "floor" = "round") => {
    const top = body.current?.getBoundingClientRect().top ?? 0;
    const raw = CALENDAR_START_HOUR * 60 + ((clientY - offset - top) / HOUR_PX) * 60;
    const snapped = Math[mode](raw / SNAP_MINUTES) * SNAP_MINUTES;
    return Math.min(Math.max(snapped, CALENDAR_START_HOUR * 60), (CALENDAR_END_HOUR + 1) * 60 - SNAP_MINUTES);
  }, []);
  // Click-drag on empty time to pick a range for a new appointment.
  const [selecting, setSelecting] = useState<{ date: string; from: number; to: number } | null>(null);
  const selectionHandled = useRef(false);
  // Dragging the bottom edge of a manual appointment.
  const [resizing, setResizing] = useState<{ id: string; date: string; start: number; end: number } | null>(null);
  const slotDrop = (date: string) => ({
    onDragOver: (event: ReactDragEvent) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    onDrop: (event: ReactDragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const payload = readDrag(event.dataTransfer);
      if (payload) onDrop(payload, date, minutesToClock(minuteAt(event.clientY, grab.current)));
      grab.current = 0;
    },
  });
  const nowTop = ((nowMinutes - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX;
  const nowLabel = compactClock(nowMinutes);
  return (
    <div data-time-grid className={days.length > 3 ? "min-w-[56rem]" : "min-w-[20rem]"}>
      <div className="sticky top-0 z-10 grid border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0,1fr))` }}>
        <div />
        {days.map((date) => {
          const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", weekday: "short" }).format(new Date(`${date}T12:00:00+07:00`));
          return (
            <div key={date} className={`border-l border-gray-200 py-2 text-center dark:border-gray-800 ${date === today ? "bg-sky-50/70 dark:bg-sky-950/30" : ""}`}>
              <div className="text-[11px] uppercase text-gray-500">{label}</div>
              <div className={`mx-auto mt-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm ${date === today ? "bg-siam-blue font-semibold text-white" : ""}`}>
                {Number(date.slice(-2))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid border-b border-gray-200 dark:border-gray-800" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0,1fr))` }}>
        <div className="px-1 py-1.5 text-[10px] font-medium uppercase leading-3 text-gray-600 dark:text-gray-400">All day</div>
        {days.map((date) => (
          <div key={date} className="min-h-[1.75rem] space-y-0.5 border-l border-gray-200 p-0.5 dark:border-gray-800" {...dropHandlers(date, null, onDrop)}>
            {jobsOnDateFromIndex(jobsByDate, date)
              .filter((job) => job.allDay || (job.start != null && (bangkokHour(job.start) < CALENDAR_START_HOUR || bangkokHour(job.start) > CALENDAR_END_HOUR)))
              .map((job) => (
                <button
                  key={job.caseId}
                  type="button"
                  draggable
                  className="block w-full cursor-grab active:cursor-grabbing"
                  aria-label={eventLabel(job)}
                  onDragStart={(event) => {
                    dragged.current = true;
                    writeDrag(event.dataTransfer, { kind: "job", id: job.caseId });
                  }}
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    onOpen(job.caseId);
                  }}
                >
                  <AllDayChip job={job} />
                </button>
              ))}
            {eventsOnDate(events, date)
              .filter((item) => item.allDay || minutesOnDate(item.end, date) <= CALENDAR_START_HOUR * 60 || minutesOnDate(item.start, date) >= (CALENDAR_END_HOUR + 1) * 60)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable
                  className="block w-full cursor-grab active:cursor-grabbing"
                  aria-label={eventAria(item)}
                  onDragStart={(event) => {
                    dragged.current = true;
                    writeDrag(event.dataTransfer, { kind: "event", id: item.id });
                  }}
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    onOpenEvent(item.id);
                  }}
                >
                  <ManualEventChip event={item} />
                </button>
              ))}
          </div>
        ))}
      </div>
      <div ref={body} className="relative">
        {HOURS.map((hour, index) => (
          <div key={hour} className="grid border-b border-gray-100 dark:border-gray-800" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0,1fr))`, height: HOUR_PX }}>
            {/* The first label sits inside its row so it never runs into the ALL DAY row; a label the Now label would cover is hidden. */}
            <div
              className={`pr-2 text-right text-[11px] text-gray-600 dark:text-gray-400 ${index === 0 ? "pt-0.5" : "-mt-2"} ${showNow && Math.abs(nowMinutes - hour * 60) < 15 ? "invisible" : ""}`}
            >
              {hourLabel(hour)}
            </div>
            {days.map((date) => (
              <button
                key={`${date}-${hour}`}
                type="button"
                aria-label={`Add appointment on ${dayHeading(date)} at ${hourLabel(hour)}`}
                data-inset-focus
                className={`border-l border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900 ${date === today ? "bg-sky-50/40 dark:bg-sky-950/20" : ""}`}
                {...slotDrop(date)}
                onPointerDown={(event) => {
                  if (event.button !== 0 || event.pointerType !== "mouse") return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  const at = minuteAt(event.clientY, 0, "floor");
                  setSelecting({ date, from: at, to: at });
                }}
                onPointerMove={(event) => {
                  if (!selecting || selecting.date !== date) return;
                  const to = minuteAt(event.clientY, 0, "floor");
                  if (to !== selecting.to) setSelecting({ ...selecting, to });
                }}
                onPointerUp={() => {
                  if (!selecting) return;
                  const start = Math.min(selecting.from, selecting.to);
                  const end = Math.max(selecting.from, selecting.to) + SNAP_MINUTES;
                  setSelecting(null);
                  selectionHandled.current = true;
                  // A plain click opens an hour from the clicked quarter; a drag uses the dragged range.
                  onAddAppointment(date, minutesToClock(start), end - start > SNAP_MINUTES ? minutesToClock(end) : undefined);
                }}
                onPointerCancel={() => setSelecting(null)}
                onClick={() => {
                  if (selectionHandled.current) {
                    selectionHandled.current = false;
                    return;
                  }
                  onAddAppointment(date, timeValue(hour));
                }}
              />
            ))}
          </div>
        ))}
        {showNow && (
          // Drawn under the cards (z-[1] vs z-[2]) so it never crosses card text; its time label lives in the gutter.
          <div className="pointer-events-none absolute inset-x-0 z-[1]" style={{ top: nowTop }} aria-hidden>
            <span className="absolute left-0 flex w-14 -translate-y-1/2 justify-end pr-1">
              <span className="rounded bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white">{nowLabel}</span>
            </span>
            <span className="absolute right-0 border-t-2 border-red-600" style={{ left: "3.5rem", top: -1 }} />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 z-[2] grid" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0,1fr))` }}>
          <div />
          {days.map((date, dayIndex) => {
            const layout = placeColumn(jobsOnDateFromIndex(jobsByDate, date), events, date, columnWidth);
            return (
            <div key={date} ref={dayIndex === 0 ? columnRef : undefined} className="relative">
              {selecting?.date === date && (
                <div
                  className="absolute inset-x-0.5 rounded-md border-2 border-dashed border-siam-blue bg-sky-100/70 px-1 text-[11px] font-semibold text-gray-900"
                  style={{
                    top: ((Math.min(selecting.from, selecting.to) - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX,
                    height: ((Math.abs(selecting.to - selecting.from) + SNAP_MINUTES) / 60) * HOUR_PX,
                  }}
                  aria-hidden
                >
                  {compactClock(Math.min(selecting.from, selecting.to))}–{compactClock(Math.max(selecting.from, selecting.to) + SNAP_MINUTES)}
                </div>
              )}
              {layout.placed.map((item) => {
                const live = resizing && item.kind === "event" && resizing.id === item.event.id && resizing.date === date ? resizing.end : item.end;
                const height = Math.max(((live - item.start) / 60) * HOUR_PX - 3, 22);
                const kind = item.kind;
                const id = item.kind === "job" ? item.job.caseId : item.event.id;
                const resizable = item.kind === "event" && !item.event.allDay && bangkokDateKey(item.event.end) === date;
                const lines = linesForHeight(height);
                const area = item.stub ? `(100% - ${OVERFLOW_STUB_PX + 2}px)` : "100%";
                return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  draggable
                  data-event
                  data-inset-focus
                  aria-label={item.kind === "job" ? eventLabel(item.job) : eventAria(item.event)}
                  className="pointer-events-auto absolute cursor-grab overflow-hidden rounded-md active:cursor-grabbing"
                  style={{
                    top: ((item.start - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX + 1,
                    height,
                    left: `calc(${area} * ${item.lane / item.lanes} + 2px)`,
                    width: `calc(${area} / ${item.lanes} - 3px)`,
                  }}
                  onPointerEnter={(event) => {
                    if (!resizing && !selecting) onPeek(kind, id, event.currentTarget, false);
                  }}
                  onPointerLeave={() => onPeekEnd()}
                  onFocus={(event) => onPeek(kind, id, event.currentTarget, true)}
                  onBlur={() => onPeekEnd()}
                  onDragStart={(event) => {
                    dragged.current = true;
                    onPeekEnd(true);
                    grab.current = event.clientY - event.currentTarget.getBoundingClientRect().top;
                    writeDrag(event.dataTransfer, item.kind === "job" ? { kind: "job", id: item.job.caseId } : { kind: "event", id: item.event.id });
                    event.currentTarget.closest("[data-time-grid]")?.querySelectorAll<HTMLElement>("[data-event]").forEach((el) => {
                      if (el !== event.currentTarget) el.classList.add("pointer-events-none");
                    });
                  }}
                  onDragEnd={(event) => {
                    grab.current = 0;
                    event.currentTarget.closest("[data-time-grid]")?.querySelectorAll("[data-event]").forEach((el) => {
                      el.classList.remove("pointer-events-none");
                    });
                  }}
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    if (item.kind === "job") onOpen(item.job.caseId);
                    else onOpenEvent(item.event.id);
                  }}
                >
                  {item.kind === "job" ? <EventCard job={item.job} lines={lines} compact /> : <ManualEventCard event={item.event} lines={lines} compact />}
                  {resizable && (
                    // Bottom edge: drag to change the end time (manual appointments only; jobs have no duration).
                    // Keyboard users change the end time in the appointment dialog.
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize hover:bg-black/10"
                      onMouseDown={(event) => {
                        // Stops the card's own drag-and-drop from starting.
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.stopPropagation();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        onPeekEnd(true);
                        setResizing({ id, date, start: item.start, end: item.end });
                      }}
                      onPointerMove={(event) => {
                        if (!resizing || resizing.id !== id) return;
                        const end = Math.max(minuteAt(event.clientY), resizing.start + SNAP_MINUTES);
                        if (end !== resizing.end) setResizing({ ...resizing, end });
                      }}
                      onPointerUp={(event) => {
                        event.stopPropagation();
                        if (!resizing || resizing.id !== id) return;
                        const end = resizing.end;
                        setResizing(null);
                        // Swallow the click that follows so the card does not open.
                        dragged.current = true;
                        if (end !== item.end) onResize(id, date, end);
                      }}
                      onPointerCancel={() => setResizing(null)}
                    />
                  )}
                </button>
                );
              })}
              {layout.overflows.map((group, index) => (
                <button
                  key={`overflow-${date}-${index}`}
                  type="button"
                  data-event
                  className="pointer-events-auto absolute flex flex-col items-center justify-start rounded-md border border-gray-400 bg-white px-0.5 pt-0.5 text-xs font-bold leading-4 text-gray-900 shadow-sm hover:bg-gray-50"
                  style={{
                    top: ((group.start - CALENDAR_START_HOUR * 60) / 60) * HOUR_PX + 1,
                    height: Math.max(((group.end - group.start) / 60) * HOUR_PX - 3, 22),
                    left: `calc(100% - ${OVERFLOW_STUB_PX}px)`,
                    width: OVERFLOW_STUB_PX - 2,
                  }}
                  aria-label={`${group.items.length} more overlapping appointments`}
                  title={`${group.items.length} more`}
                  onClick={() => onOverflow(date, group.items)}
                >
                  +{group.items.length}
                  <span className="text-[10px] font-medium text-gray-700">more</span>
                </button>
              ))}
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DaySchedule({
  date,
  jobs,
  events,
  today,
  nowMinutes,
  onOpen,
  onOpenEvent,
  onDrop,
  onAddAppointment,
  dragged,
  detailed = false,
}: {
  date: string;
  jobs: CalendarJobRecord[];
  events: ManualCalendarEvent[];
  today: boolean;
  nowMinutes: number;
  onOpen: (id: string) => void;
  onOpenEvent: (id: string) => void;
  onDrop: (payload: DragPayload, date: string, time: DropTime) => void;
  onAddAppointment: (date: string, time: string) => void;
  dragged: { current: boolean };
  detailed?: boolean;
}) {
  const allDay = jobs.filter((job) => job.allDay || (job.start != null && (bangkokHour(job.start) < CALENDAR_START_HOUR || bangkokHour(job.start) > CALENDAR_END_HOUR)));
  const allDayEvents = events.filter((item) => item.allDay || minutesOnDate(item.end, date) <= CALENDAR_START_HOUR * 60 || minutesOnDate(item.start, date) >= (CALENDAR_END_HOUR + 1) * 60);
  return (
    <div>
      <h2 className="px-4 py-3 text-lg font-medium">{dayHeading(date)}</h2>
      {(allDay.length > 0 || allDayEvents.length > 0) && (
        <div className="space-y-1 border-b border-gray-200 px-3 pb-2 dark:border-gray-800" {...dropHandlers(date, null, onDrop)}>
          {allDay.map((job) => (
            <button
              key={job.caseId}
              type="button"
              draggable
              className="block w-full cursor-grab active:cursor-grabbing"
              aria-label={eventLabel(job)}
              onDragStart={(event) => {
                dragged.current = true;
                writeDrag(event.dataTransfer, { kind: "job", id: job.caseId });
              }}
              onClick={() => {
                if (dragged.current) {
                  dragged.current = false;
                  return;
                }
                onOpen(job.caseId);
              }}
            >
              <EventCard job={job} />
            </button>
          ))}
          {allDayEvents.map((item) => (
            <button
              key={item.id}
              type="button"
              draggable
              className="block w-full cursor-grab active:cursor-grabbing"
              aria-label={eventAria(item)}
              onDragStart={(event) => {
                dragged.current = true;
                writeDrag(event.dataTransfer, { kind: "event", id: item.id });
              }}
              onClick={() => {
                if (dragged.current) {
                  dragged.current = false;
                  return;
                }
                onOpenEvent(item.id);
              }}
            >
              <ManualEventCard event={item} />
            </button>
          ))}
        </div>
      )}
      {HOURS.map((hour) => {
        const slotJobs = jobs.filter((job) => !job.allDay && job.start && bangkokHour(job.start) === hour);
        const slotEvents = events.filter((item) => !item.allDay && minutesOnDate(item.start, date) >= hour * 60 && minutesOnDate(item.start, date) < (hour + 1) * 60);
        const showNow = today && nowMinutes >= hour * 60 && nowMinutes < (hour + 1) * 60;
        return (
          <div key={hour} className="grid grid-cols-[4.5rem_1fr] border-b border-gray-100 dark:border-gray-800">
            <div className="px-2 py-2 text-xs text-gray-500">{hourLabel(hour)}</div>
            <div className={`relative min-h-16 border-l border-gray-100 px-2 py-1 dark:border-gray-800 ${today ? "bg-sky-50/40 dark:bg-sky-950/20" : ""}`} {...dropHandlers(date, timeValue(hour), onDrop)}>
              {showNow && <p className="mb-1 text-xs font-semibold text-red-600">Now</p>}
              {slotJobs.map((job) => (
                <button
                  key={job.caseId}
                  type="button"
                  draggable
                  className="mb-1 block w-full cursor-grab active:cursor-grabbing"
                  aria-label={eventLabel(job)}
                  onDragStart={(event) => {
                    dragged.current = true;
                    writeDrag(event.dataTransfer, { kind: "job", id: job.caseId });
                  }}
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    onOpen(job.caseId);
                  }}
                >
                  {detailed ? <DayDetail job={job} /> : <EventCard job={job} />}
                </button>
              ))}
              {slotEvents.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable
                  className="mb-1 block w-full cursor-grab active:cursor-grabbing"
                  aria-label={eventAria(item)}
                  onDragStart={(event) => {
                    dragged.current = true;
                    writeDrag(event.dataTransfer, { kind: "event", id: item.id });
                  }}
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    onOpenEvent(item.id);
                  }}
                >
                  <ManualEventCard event={item} />
                </button>
              ))}
              {slotJobs.length === 0 && slotEvents.length === 0 && (
                <button type="button" className="block min-h-14 w-full rounded-lg text-xs text-gray-400 hover:bg-white/80 dark:hover:bg-gray-900" aria-label={`Add appointment on ${dayHeading(date)} at ${hourLabel(hour)}`} onClick={() => onAddAppointment(date, timeValue(hour))}>
                  <span className="sr-only">Add appointment at {hourLabel(hour)}</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
      {jobs.length === 0 && events.length === 0 && <p className="px-4 py-6 text-sm text-gray-500">Nothing scheduled.</p>}
    </div>
  );
}

function DayDetail({ job }: { job: CalendarJobRecord }) {
  const style = provinceStyle(job.province);
  const place = job.province ?? "Province needed";
  return (
    <span className="block rounded-xl border px-3 py-2 text-left" style={provinceChipStyle(job.province)}>
      <span className="inline-flex rounded px-1.5 py-0.5 text-xs font-bold text-white" style={{ backgroundColor: style.accent }}>{place}</span>
      <span className="mt-1 block text-sm font-semibold">{job.start ? clockLabel(job.start, job.allDay) : "Time TBD"}</span>
      <span className="block text-base font-semibold">{job.customerName}</span>
      <span className="block text-sm">{job.serviceName}</span>
      <span className="mt-1 block text-sm opacity-80">{job.staffName}</span>
      {job.status === "cancelled" && <span className="block text-sm line-through">Cancelled</span>}
    </span>
  );
}

function AgendaList({
  dates,
  jobsByDate,
  events,
  today,
  nowMinutes,
  onOpen,
  onOpenEvent,
}: {
  dates: string[];
  jobsByDate: Map<string, CalendarJobRecord[]>;
  events: ManualCalendarEvent[];
  today: string;
  nowMinutes: number;
  onOpen: (id: string) => void;
  onOpenEvent: (id: string) => void;
}) {
  const groups = dates
    .map((date) => ({ date, jobs: jobsOnDateFromIndex(jobsByDate, date), events: eventsOnDate(events, date) }))
    .filter((group) => group.jobs.length > 0 || group.events.length > 0 || group.date === today);
  return (
    <div className="divide-y divide-gray-200 dark:divide-gray-800">
      {groups.map((group) => (
        <section key={group.date} className="px-3 py-3">
          <h2 id={group.date === today ? "calendar-today" : undefined} className="flex flex-wrap items-baseline gap-2 text-sm font-semibold">
            <span>
              {group.date === today ? "Today · " : ""}
              {dayHeading(group.date)}
            </span>
            <span className="text-xs font-medium text-gray-500">
              {group.jobs.length + group.events.length} {group.jobs.length + group.events.length === 1 ? "item" : "items"}
            </span>
          </h2>
          {group.jobs.length === 0 && group.events.length === 0 && <p className="mt-2 text-sm text-gray-500">Nothing scheduled.</p>}
          <ul className="mt-2 space-y-2">
            {group.events.map((item) => (
              <li key={item.id}>
                <button type="button" className="block w-full" aria-label={eventAria(item)} onClick={() => onOpenEvent(item.id)}>
                  <ManualEventCard event={item} />
                </button>
              </li>
            ))}
            {group.jobs.map((job) => {
              const minutes = job.start && !job.allDay ? bangkokMinutes(job.start) : null;
              const upcoming = group.date === today && minutes != null && minutes >= nowMinutes;
              const marker = calendarStatusMarker(job.status, job.allDay);
              return (
                <li key={job.caseId}>
                  {upcoming && minutes != null && minutes < nowMinutes + 60 && <p className="mb-1 text-xs font-semibold text-red-600">Coming up</p>}
                  <button type="button" className="block w-full" aria-label={eventLabel(job)} onClick={() => onOpen(job.caseId)}>
                    <DayDetail job={job} />
                  </button>
                  <p className="mt-0.5 px-1 text-[11px] text-gray-500">
                    {marker.label}
                    {" · "}
                    {job.staffName}
                    {job.province ? ` · ${job.province}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {groups.length === 0 && <p className="px-4 py-8 text-sm text-gray-500">Nothing scheduled in this range.</p>}
    </div>
  );
}

function JobPopover({
  job,
  staff,
  freelancers,
  pending,
  error,
  onClose,
  onReschedule,
  onStaff,
  onProvince,
  onStatus,
}: {
  job: CalendarJobRecord;
  staff: StaffOption[];
  freelancers: StaffOption[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onReschedule: (date: string, time: string, timeTbd: boolean) => void;
  onStaff: (staffId: string | null) => void;
  onProvince: (province: string | null) => void;
  onStatus: (status: "completed" | "cancelled") => void;
}) {
  const date = jobDate(job);
  const time = job.start && !job.allDay
    ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(job.start))
    : "09:00";
  const [nextDate, setNextDate] = useState(date);
  const [nextTime, setNextTime] = useState(time);
  const [timeTbd, setTimeTbd] = useState(job.allDay || !job.start);
  const [editing, setEditing] = useState(!job.start);
  const [province, setProvince] = useState(job.province ?? "");
  const [staffId, setStaffId] = useState(job.staffId ?? "");

  useEffect(() => {
    setProvince(job.province ?? "");
    setStaffId(job.staffId ?? "");
  }, [job.caseId, job.province, job.staffId]);

  useEffect(() => {
    if (!error) return;
    setProvince(job.province ?? "");
    setStaffId(job.staffId ?? "");
  }, [error, job.province, job.staffId]);

  const [copied, setCopied] = useState<string | null>(null);
  const marker = calendarStatusMarker(job.status, job.allDay);
  const paymentLabel =
    job.outstandingSatang <= 0 && job.totalSatang > 0
      ? "Paid"
      : job.paidSatang > 0
        ? `Partial · ${formatThb(job.outstandingSatang)} due`
        : job.totalSatang > 0
          ? "Unpaid"
          : "No invoice amount";

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-stretch md:justify-end md:bg-black/20" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-job-title"
        className="max-h-[92vh] w-full overflow-auto rounded-t-2xl bg-white p-4 shadow-2xl dark:bg-gray-950 md:mt-0 md:h-full md:max-h-none md:w-[26rem] md:rounded-none md:border-l md:border-gray-200 dark:md:border-gray-700"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 rounded-lg border px-2 py-1" style={{ ...provinceChipStyle(province || null), borderStyle: marker.borderStyle }}>
            <p className="text-xs font-bold">{province || "Province needed"}</p>
            <h2 id="calendar-job-title" className="truncate text-lg font-semibold">{job.customerName}</h2>
            <p className="truncate text-sm">{job.serviceName}</p>
            <p className="mt-0.5 text-xs font-medium opacity-80">{marker.label}</p>
          </div>
          <button type="button" className="inline-flex h-11 w-11 items-center justify-center" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-2"><dt className="text-gray-500">Work ID</dt><dd className="font-medium">{job.caseNumber}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-gray-500">When</dt><dd className="text-right font-medium">{job.start ? `${dayHeading(date)} · ${clockLabel(job.start, job.allDay)}` : "Unscheduled"}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-gray-500">Staff</dt><dd className="font-medium">{job.staffName}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-gray-500">Status</dt><dd className="font-medium">{CASE_STATUS_LABELS[job.status].en}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-gray-500">Payment</dt><dd className="text-right font-medium">{paymentLabel}</dd></div>
          {job.location && <div className="text-gray-600 dark:text-gray-300">{job.location}</div>}
          {job.customerPhone && (
            <div className="flex items-center justify-between gap-2">
              <span>{job.customerPhone}</span>
              <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-siam-blue hover:bg-gray-100 dark:hover:bg-gray-900" onClick={() => copyText("phone", job.customerPhone!)} aria-label="Copy phone">
                <Copy className="h-3.5 w-3.5" />
                {copied === "phone" ? "Copied" : "Copy"}
              </button>
            </div>
          )}
          {job.customerEmail && (
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">{job.customerEmail}</span>
              <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-siam-blue hover:bg-gray-100 dark:hover:bg-gray-900" onClick={() => copyText("email", job.customerEmail!)} aria-label="Copy email">
                <Copy className="h-3.5 w-3.5" />
                {copied === "email" ? "Copied" : "Copy"}
              </button>
            </div>
          )}
          <div className="pt-1 text-gray-600 dark:text-gray-300">
            {formatThb(job.totalSatang)} · Deposit {formatThb(job.depositSatang)}
          </div>
          {job.invoiceNumber && <div>Invoice {job.invoiceNumber}</div>}
          {job.description && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-2 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
              <p className="font-semibold">Notes</p>
              <p className="mt-1 whitespace-pre-wrap">{job.description}</p>
            </div>
          )}
        </dl>
        {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link href={`/admin/work-center/${job.caseId}`} className="inline-flex h-11 items-center justify-center rounded-lg bg-siam-blue text-sm font-semibold text-white">Open work</Link>
          <Link href={`/admin/jobs/${job.caseId}`} className="inline-flex h-11 items-center justify-center rounded-lg border text-sm font-medium">Edit</Link>
          <button type="button" className="h-11 rounded-lg border text-sm font-medium" onClick={() => setEditing((open) => !open)}>Reschedule</button>
          {job.invoiceId ? (
            <Link href={`/admin/invoices/${job.invoiceId}`} className="inline-flex h-11 items-center justify-center rounded-lg border text-sm font-medium">Invoice</Link>
          ) : (
            <span className="inline-flex h-11 items-center justify-center rounded-lg border text-sm text-gray-400">No invoice</span>
          )}
          {job.customerPhone && <a href={`tel:${job.customerPhone}`} className="inline-flex h-11 items-center justify-center rounded-lg border text-sm">Call</a>}
          {job.customerPhone && <a href={waHref(job.customerPhone)} className="inline-flex h-11 items-center justify-center rounded-lg border text-sm">WhatsApp</a>}
          {job.status !== "completed" && canTransitionCaseStatus(job.status, "completed") && (
            <button type="button" disabled={pending} className="h-11 rounded-lg border text-sm" onClick={() => onStatus("completed")}>Mark complete</button>
          )}
          {job.status !== "cancelled" && canTransitionCaseStatus(job.status, "cancelled") && (
            <button type="button" disabled={pending} className="h-11 rounded-lg border text-sm" onClick={() => onStatus("cancelled")}>Cancel job</button>
          )}
        </div>
        {editing && (
          <form
            className="mt-3 space-y-2 border-t border-gray-200 pt-3 dark:border-gray-800"
            onSubmit={(event) => {
              event.preventDefault();
              if (!nextDate) return;
              onReschedule(nextDate, nextTime, timeTbd);
            }}
          >
            <label className="block text-sm">
              Date
              <input type="date" required value={nextDate} onChange={(event) => setNextDate(event.target.value)} className="mt-1 h-11 w-full rounded-lg border px-3 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <label className="block text-sm">
              Time
              <input type="time" value={nextTime} disabled={timeTbd} onChange={(event) => setNextTime(event.target.value)} className="mt-1 h-11 w-full rounded-lg border px-3 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <label className="flex h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={timeTbd} onChange={(event) => setTimeTbd(event.target.checked)} />
              Time is TBD
            </label>
            <button type="submit" disabled={pending} className="h-11 w-full rounded-lg bg-siam-blue text-sm font-semibold text-white disabled:opacity-60">
              {pending ? "Saving…" : "Save schedule"}
            </button>
          </form>
        )}
        <label className="mt-3 block text-sm">
          Assigned
          <select
            className="mt-1 h-11 w-full rounded-lg border px-2 dark:border-gray-600 dark:bg-gray-900"
            value={staffId}
            disabled={pending}
            onChange={(event) => {
              const next = event.target.value;
              setStaffId(next);
              onStaff(next || null);
            }}
          >
            <option value="">TBD</option>
            <AssigneeOptions staff={staff} freelancers={freelancers} />
          </select>
        </label>
        <label className="mt-3 block text-sm">
          Province
          <select
            className="mt-1 h-11 w-full rounded-lg border px-2 dark:border-gray-600 dark:bg-gray-900"
            value={province}
            disabled={pending}
            onChange={(event) => {
              const next = event.target.value;
              setProvince(next);
              onProvince(next || null);
            }}
          >
            <option value="">Province needed</option>
            {provinceOptions().map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

/** Placeholder while the next dates load (navigation is a server round trip). */
function CalendarSkeleton() {
  return (
    <div className="animate-pulse p-3" aria-hidden>
      <div className="mb-3 grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="h-10 rounded-md bg-gray-100" />
        ))}
      </div>
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} className="mb-2 grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }, (_, col) => (
            <div key={col} className={`h-14 rounded-md ${(row + col) % 3 === 0 ? "bg-gray-200" : "bg-gray-50"}`} />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading calendar…</span>
    </div>
  );
}

function ConfirmDialog({
  title,
  body,
  confirmLabel = "Confirm",
  pending,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel?: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 md:items-center" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="calendar-confirm-title" className="w-full max-w-md rounded-2xl bg-white p-4 dark:bg-gray-950">
        <h2 id="calendar-confirm-title" className="text-lg font-bold">{title}</h2>
        <p className="mt-2 text-sm">{body}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-11 flex-1 rounded-lg border" onClick={onCancel}>Cancel</button>
          <button type="button" disabled={pending} className="h-11 flex-1 rounded-lg bg-siam-blue font-semibold text-white disabled:opacity-60" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function printRows(date: string, jobs: CalendarJobRecord[], events: ManualCalendarEvent[]) {
  const rows = [
    ...jobsOnDate(jobs, date).map((job) => {
      const place = provinceChipStyle(job.province);
      return {
        key: `job-${job.caseId}`,
        sort: job.start && !job.allDay ? bangkokMinutes(job.start) : -1,
        text: `${job.province ?? "Province needed"} · ${job.start ? clockLabel(job.start, job.allDay) : "TBD"} · ${job.customerName} · ${job.serviceName} · ${job.staffName}${job.status === "cancelled" ? " · Cancelled" : ""}`,
        ...place,
      };
    }),
    ...eventsOnDate(events, date).map((event) => {
      const place = eventChipStyle(event);
      return {
        key: `event-${event.id}`,
        sort: event.allDay ? -1 : bangkokMinutes(event.start),
        text: `${event.province ? `${event.province} · ` : ""}${clockLabel(event.start, event.allDay)} · ${event.title}${event.serviceName ? ` · ${event.serviceName}` : ""}${event.location ? ` · ${event.location}` : ""}${event.staffName ? ` · ${event.staffName}` : ""} · Event`,
        ...place,
      };
    }),
  ];
  return rows.sort((a, b) => a.sort - b.sort);
}

function PrintLine({ text, backgroundColor, color, boxShadow, className = "" }: { text: string; backgroundColor: string; color: string; boxShadow: string; className?: string }) {
  return (
    <p className={`mt-0.5 rounded-sm px-1 ${className}`} style={{ backgroundColor, color, boxShadow }}>{text}</p>
  );
}

function PrintableView({
  view,
  title,
  jobs,
  events,
  days,
  monthDates,
  monthKey,
  agenda,
  today,
}: {
  view: CalendarViewName;
  title: string;
  jobs: CalendarJobRecord[];
  events: ManualCalendarEvent[];
  days: string[];
  monthDates: string[];
  monthKey: string;
  agenda: string[];
  today: string;
}) {
  return (
    <div className="hidden bg-white text-black print:block" style={{ printColorAdjust: "exact" }}>
      <h1 className="text-xl font-bold">SiamEZ · {title}</h1>
      <p className="mb-4 text-sm">{viewLabel(view)} view</p>
      {view === "month" && (
        <div>
          <div className="grid grid-cols-7 border-b text-center text-xs font-semibold">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDates.map((date) => {
              const rows = printRows(date, jobs, events);
              return (
                <div key={date} className="min-h-24 break-inside-avoid border-b border-r p-1 text-[10px] leading-tight">
                  <p className={`font-semibold ${date.startsWith(monthKey) ? "" : "text-gray-500"}`}>{Number(date.slice(-2))}</p>
                  {rows.map((row) => (
                    <PrintLine key={row.key} text={row.text} backgroundColor={row.backgroundColor} color={row.color} boxShadow={row.boxShadow} />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {view === "agenda" && agenda.map((date) => {
        const rows = printRows(date, jobs, events);
        if (rows.length === 0 && date !== today) return null;
        return (
          <section key={date} className="mb-4 break-inside-avoid">
            <h2 className="text-base font-semibold">{date === today ? "Today · " : ""}{dayHeading(date)}</h2>
            {rows.length === 0 ? <p className="text-sm">Nothing scheduled.</p> : rows.map((row) => <PrintLine key={row.key} className="text-sm" text={row.text} backgroundColor={row.backgroundColor} color={row.color} boxShadow={row.boxShadow} />)}
          </section>
        );
      })}
      {view !== "month" && view !== "agenda" && days.map((date) => {
        const rows = printRows(date, jobs, events);
        return (
          <section key={date} className="mb-4 break-inside-avoid">
            <h2 className="text-base font-semibold">{date === today ? "Today · " : ""}{dayHeading(date)}</h2>
            {rows.length === 0 ? <p className="text-sm">Nothing scheduled.</p> : rows.map((row) => <PrintLine key={row.key} className="text-sm" text={row.text} backgroundColor={row.backgroundColor} color={row.color} boxShadow={row.boxShadow} />)}
          </section>
        );
      })}
    </div>
  );
}
