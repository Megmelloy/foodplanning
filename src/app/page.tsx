"use client";

import { useState, type FormEvent } from "react";
import { CuisineSwipeDeck } from "./cuisine-swipe-deck";
import {
  budgets,
  createCalendarEvent,
  createDiningPlan,
  cuisines,
  dietaryNeeds,
  formatSchedule,
  invitesRemaining,
  maxDaysAhead,
  maxParticipants,
  minParticipants,
  parseDiningInput,
  parseSchedule,
  recordCuisinePreference,
  type Budget,
  type Cuisine,
  type CuisinePreference,
  type DiningParticipant,
  type DiningPlan,
} from "@/lib/social-dining";

type PersonDraft = DiningParticipant & { id: number; reviewed: Cuisine[] };
type Step = 1 | 2 | 3;

const cuisineIcons: Record<Cuisine, string> = {
  Italian: "🍝",
  Mexican: "🌮",
  Japanese: "🍣",
  Indian: "🍛",
  Thai: "🍜",
  Mediterranean: "🥙",
  Chinese: "🥟",
  American: "🍔",
};
const budgetLabels: Record<Budget, string> = {
  $: "Budget-friendly",
  $$: "Mid-range",
  $$$: "Splurge",
};
const steps: { number: Step; label: string; hint: string }[] = [
  { number: 1, label: "Where & when", hint: "Area and time" },
  { number: 2, label: "Tastes", hint: "Loves and skips" },
  { number: 3, label: "Shortlist", hint: "Choose and save" },
];

const card =
  "rounded-[2rem] border border-ink/10 bg-white p-5 shadow-[0_24px_60px_-42px_rgba(28,25,23,0.55)] sm:p-8";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 font-semibold text-white shadow-lg shadow-ink/15 transition hover:-translate-y-0.5 hover:bg-black disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-ink/25 disabled:shadow-none";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-ink/15 bg-white px-5 py-3.5 font-semibold text-ink transition hover:border-ink/35 hover:bg-cream";

function newPerson(id: number): PersonDraft {
  return {
    id,
    reviewed: [],
    liked: [],
    avoided: [],
    dietaryNeeds: [],
    budget: "$$",
    notes: "",
  };
}

function hasCompletedTastes(person: PersonDraft) {
  return person.reviewed.length === cuisines.length;
}

function demoDinnerDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function StepHeading({
  number,
  id,
  title,
  description,
}: {
  number: Step;
  id: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-tomato">
        Step {number} of 3
      </p>
      <h2
        id={id}
        className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
      >
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-ink/65">{description}</p>
    </div>
  );
}

export default function Home() {
  const [area, setArea] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");
  const [detailsReady, setDetailsReady] = useState(false);
  const [errorField, setErrorField] = useState<"area" | "schedule" | null>(
    null,
  );
  const [people, setPeople] = useState<PersonDraft[]>([newPerson(1)]);
  const [nextId, setNextId] = useState(2);
  const [activeId, setActiveId] = useState(1);
  const [step, setStep] = useState<Step>(1);
  const [plan, setPlan] = useState<DiningPlan | null>(null);
  const [error, setError] = useState("");
  const [finalChoice, setFinalChoice] = useState<Cuisine | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const activeIndex = Math.max(
    0,
    people.findIndex((person) => person.id === activeId),
  );
  const activePerson = people[activeIndex];
  const finalOption = plan?.options.find(
    (option) => option.cuisine === finalChoice,
  );
  const groupBudget =
    budgets.find((budget) =>
      people.some((person) => person.budget === budget),
    ) ?? "$$";
  const groupNeeds = dietaryNeeds.filter((need) =>
    people.some((person) => person.dietaryNeeds.includes(need)),
  );
  const groupNotes = people.flatMap((person, index) =>
    person.notes.trim()
      ? [{ person: index + 1, text: person.notes.trim() }]
      : [],
  );
  const readyCount = people.filter(hasCompletedTastes).length;
  const organizer = people[0];
  const guests = people.slice(1);
  const organizerActive = activePerson?.id === organizer.id;
  const invitesLeft = invitesRemaining(people.length);
  const when = date && time ? formatSchedule({ date, time }) : null;

  function showStep(next: Step) {
    setStep(next);
    setError("");
    setErrorField(null);
    document
      .getElementById("planner")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function canVisit(target: Step) {
    return (
      target === 1 ||
      (target === 2 && detailsReady) ||
      (target === 3 && plan !== null)
    );
  }

  function editDetails(update: () => void) {
    update();
    setDetailsReady(false);
    clearPlan();
  }

  function clearPlan() {
    setPlan(null);
    setFinalChoice(null);
    setIsDemo(false);
    setError("");
    setErrorField(null);
  }

  function loadDemoGroup() {
    const demoPeople: PersonDraft[] = [
      {
        ...newPerson(1),
        reviewed: [...cuisines],
        liked: ["Italian", "Mexican"],
        avoided: ["American"],
        dietaryNeeds: ["Vegetarian"],
        notes: "Outdoor seating",
      },
      {
        ...newPerson(2),
        reviewed: [...cuisines],
        liked: ["Italian", "Japanese"],
        avoided: ["Thai"],
        budget: "$",
        dietaryNeeds: ["Gluten-free"],
      },
      {
        ...newPerson(3),
        reviewed: [...cuisines],
        liked: ["Mexican", "Thai"],
        avoided: ["Chinese"],
        dietaryNeeds: ["Vegan"],
      },
    ];
    const demoArea = "Capitol Hill, Seattle";
    const demoSchedule = { date: demoDinnerDate(), time: "19:00" };
    const input = parseDiningInput({
      area: demoArea,
      schedule: demoSchedule,
      participants: demoPeople,
    });

    if (!input) {
      setError("The sample group could not be loaded. Please try again.");
      return;
    }

    setArea(demoArea);
    setDate(demoSchedule.date);
    setTime(demoSchedule.time);
    setDetailsReady(true);
    setPeople(demoPeople);
    setNextId(4);
    setActiveId(1);
    setPlan(createDiningPlan(input));
    setFinalChoice(null);
    setIsDemo(true);
    showStep(3);
  }

  function startOwnPlan() {
    setArea("");
    setDate("");
    setTime("19:00");
    setDetailsReady(false);
    setPeople([newPerson(1)]);
    setNextId(2);
    setActiveId(1);
    setPlan(null);
    setFinalChoice(null);
    setIsDemo(false);
    showStep(1);
  }

  function updatePerson(id: number, changes: Partial<Omit<PersonDraft, "id">>) {
    setPeople((current) =>
      current.map((person) =>
        person.id === id ? { ...person, ...changes } : person,
      ),
    );
    clearPlan();
  }

  function setPreference(
    person: PersonDraft,
    cuisine: Cuisine,
    preference: CuisinePreference,
  ) {
    updatePerson(
      person.id,
      recordCuisinePreference(person, cuisine, preference),
    );
  }

  function joinGroup() {
    if (invitesLeft === 0) return;
    setPeople((current) => [...current, newPerson(nextId)]);
    setActiveId(nextId);
    setNextId((current) => current + 1);
    clearPlan();
  }

  function removeGuest(id: number) {
    if (!organizerActive || id === organizer.id || people.length <= 1) return;
    setPeople((current) => current.filter((person) => person.id !== id));
    clearPlan();
  }

  function continueFromDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!area.trim()) {
      setError("Enter a city, neighborhood, or ZIP code to continue.");
      setErrorField("area");
      return;
    }
    if (!parseSchedule({ date, time })) {
      setError(
        `Pick a date and time that hasn't passed yet, within the next ${maxDaysAhead} days.`,
      );
      setErrorField("schedule");
      return;
    }
    setDetailsReady(true);
    showStep(2);
  }

  function downloadCalendar() {
    if (!plan || !finalOption) return;
    const file = new Blob([createCalendarEvent(plan, finalOption.cuisine)], {
      type: "text/calendar;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `table-sync-${plan.schedule.date}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
  }

  function buildShortlist() {
    if (people.length < minParticipants || readyCount !== people.length) {
      setError(
        `At least ${minParticipants} people must join, and everyone must answer all ${cuisines.length} cuisines before building the shortlist.`,
      );
      return;
    }
    if (plan) {
      showStep(3);
      return;
    }
    const input = parseDiningInput({
      area,
      schedule: { date, time },
      participants: people,
    });
    if (!input) {
      setError(
        parseSchedule({ date, time })
          ? `Add valid tastes for ${minParticipants}-${maxParticipants} people.`
          : "Your dinner time has passed. Go back to step 1 and pick a new one.",
      );
      return;
    }
    const nextPlan = createDiningPlan(input);
    setPlan(nextPlan);
    setFinalChoice(null);
    showStep(3);
  }

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-cream/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-3 py-4 sm:px-5">
          <p className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-xl font-bold tracking-tight">
            <span
              aria-hidden
              className="grid h-9 w-9 place-items-center rounded-xl bg-tomato text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3.5" />
              </svg>
            </span>
            Table Sync
          </p>
          <span className="whitespace-nowrap rounded-full bg-herb/10 px-2.5 py-1.5 text-xs font-semibold text-herb sm:px-3">
            <span className="hidden sm:inline">Small group · up to </span>
            <span className="sm:hidden">Up to </span>
            {maxParticipants}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16">
        <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-ink px-6 py-10 text-white sm:px-12 sm:py-14">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-tomato/60 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-28 right-48 h-64 w-64 rounded-full bg-saffron/35 blur-3xl"
          />
          <div className="relative grid items-center gap-10 md:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-saffron">
                Group dining, minus the group chat
              </p>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                Dinner, decided together.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-white/75">
                Collect everyone&apos;s cravings and dealbreakers, get a
                shortlist that respects all of them, and choose dinner in
                minutes.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {isDemo ? (
                  <>
                    <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-saffron">
                      Sample group · 3 people
                    </span>
                    <button
                      type="button"
                      onClick={startOwnPlan}
                      className="rounded-full border border-white/25 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                      Start your own plan
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={loadDemoGroup}
                      className="inline-flex items-center gap-2 rounded-full bg-saffron px-5 py-3 font-semibold text-ink shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-white"
                    >
                      <span aria-hidden>✦</span> See a sample plan
                    </button>
                    <span className="text-sm text-white/65">
                      A ready-to-click group, no setup needed
                    </span>
                  </>
                )}
              </div>
            </div>
            <div aria-hidden className="hidden grid-cols-4 gap-3 md:grid">
              {cuisines.map((cuisine, index) => (
                <div
                  key={cuisine}
                  className={`grid aspect-square place-items-center rounded-2xl bg-white/10 text-3xl ring-1 ring-white/10 ${index % 2 ? "translate-y-3" : ""}`}
                >
                  {cuisineIcons[cuisine]}
                </div>
              ))}
            </div>
          </div>
        </section>

        <nav
          id="planner"
          aria-label="Planning progress"
          className="mt-8 scroll-mt-24"
        >
          <ol className="grid grid-cols-3 gap-2 rounded-[1.5rem] border border-ink/10 bg-white p-2">
            {steps.map((item) => {
              const current = item.number === step;
              const done =
                item.number < step ||
                (item.number === 3 && finalOption !== undefined);
              const reachable = canVisit(item.number);
              return (
                <li key={item.number}>
                  <button
                    type="button"
                    disabled={current || !reachable}
                    aria-current={current ? "step" : undefined}
                    aria-label={`Step ${item.number}: ${item.label}`}
                    onClick={() => showStep(item.number)}
                    className={`flex w-full min-w-0 items-center gap-2 rounded-2xl px-2 py-3 text-left transition disabled:cursor-default sm:gap-3 sm:px-3 ${current ? "bg-ink text-white" : reachable ? "hover:bg-cream" : "opacity-45"}`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${current ? "bg-saffron text-ink" : done ? "bg-herb text-white" : "bg-ink/10"}`}
                    >
                      {done && !current ? "✓" : item.number}
                    </span>
                    <span className="min-w-0 max-[380px]:hidden">
                      <span className="block truncate text-sm font-semibold">
                        {item.label}
                      </span>
                      <span className="hidden text-xs opacity-65 sm:block">
                        {item.hint}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {step === 1 && (
              <form
                onSubmit={continueFromDetails}
                noValidate
                className={`${card} step-panel`}
                aria-labelledby="where-heading"
              >
                <StepHeading
                  number={1}
                  id="where-heading"
                  title="Where and when?"
                  description="The organizer sets the area and one dinner time. Use a public area, not a home address."
                />
                <label htmlFor="area" className="text-sm font-semibold">
                  Area
                </label>
                <div className="relative mt-2">
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/40"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  <input
                    id="area"
                    value={area}
                    maxLength={120}
                    autoComplete="address-level2"
                    placeholder="Capitol Hill, Seattle or 98102"
                    aria-invalid={errorField === "area" ? true : undefined}
                    aria-describedby={
                      errorField === "area"
                        ? "area-help details-error"
                        : "area-help"
                    }
                    className="w-full rounded-2xl border border-ink/15 bg-cream/60 py-4 pl-12 pr-4 text-lg transition placeholder:text-ink/35 focus:border-herb focus:bg-white"
                    onChange={(event) =>
                      editDetails(() => setArea(event.target.value))
                    }
                  />
                </div>
                <p id="area-help" className="mt-2 text-sm text-ink/55">
                  Used only to build restaurant searches on Google Maps.
                </p>

                <fieldset
                  className="mt-6"
                  aria-describedby={
                    errorField === "schedule"
                      ? "when-help details-error"
                      : "when-help"
                  }
                >
                  <legend className="text-sm font-semibold">
                    Dinner date and time
                  </legend>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {[
                      {
                        id: "dinner-date",
                        label: "Date",
                        type: "date",
                        value: date,
                        set: setDate,
                      },
                      {
                        id: "dinner-time",
                        label: "Time",
                        type: "time",
                        value: time,
                        set: setTime,
                      },
                    ].map((field) => (
                      <div key={field.id}>
                        <label htmlFor={field.id} className="sr-only">
                          {field.label}
                        </label>
                        <input
                          id={field.id}
                          type={field.type}
                          value={field.value}
                          required
                          step={field.type === "time" ? 900 : undefined}
                          aria-invalid={
                            errorField === "schedule" ? true : undefined
                          }
                          className="w-full rounded-2xl border border-ink/15 bg-cream/60 px-4 py-4 text-lg transition focus:border-herb focus:bg-white"
                          onChange={(event) =>
                            editDetails(() => field.set(event.target.value))
                          }
                        />
                      </div>
                    ))}
                  </div>
                  <p id="when-help" className="mt-2 text-sm text-ink/55">
                    One set time for the whole group, up to a year out. Check
                    that places are open then.
                  </p>
                </fieldset>
                {error && (
                  <p
                    id="details-error"
                    role="alert"
                    className="mt-3 text-sm font-medium text-tomato"
                  >
                    {error}
                  </p>
                )}

                <ul className="mt-8 grid gap-3 sm:grid-cols-3">
                  {[
                    [
                      "💛",
                      "Share tastes",
                      "Join on this device and swipe cuisines Love, Open, or Skip.",
                    ],
                    [
                      "✨",
                      "Get a shortlist",
                      "Any skip is removed; favorites rise to the top.",
                    ],
                    [
                      "🗓️",
                      "Choose and save",
                      "The organizer chooses a pick to add to everyone's calendar.",
                    ],
                  ].map(([icon, title, text]) => (
                    <li key={title} className="rounded-2xl bg-cream/70 p-4">
                      <span aria-hidden className="text-2xl">
                        {icon}
                      </span>
                      <p className="mt-2 font-semibold">{title}</p>
                      <p className="mt-1 text-sm text-ink/60">{text}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 flex justify-end">
                  <button type="submit" className={primaryButton}>
                    Next: everyone&apos;s tastes <span aria-hidden>→</span>
                  </button>
                </div>
              </form>
            )}

            {step === 2 && activePerson && (
              <section
                className={`${card} step-panel`}
                aria-labelledby="tastes-heading"
              >
                <StepHeading
                  number={2}
                  id="tastes-heading"
                  title="What's everyone craving?"
                  description="Join the group on this device. Each person answers every cuisine with Love, Open, or Skip; one skip removes it for everyone."
                />
                <div
                  role="group"
                  aria-label="Choose whose tastes to edit"
                  className="flex flex-wrap items-center gap-2"
                >
                  {people.map((person, index) => {
                    const active = person.id === activePerson.id;
                    return (
                      <button
                        key={person.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveId(person.id)}
                        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${active ? "border-ink bg-ink text-white" : "border-ink/15 bg-white hover:border-ink/40"}`}
                      >
                        <span
                          aria-hidden
                          className={`h-2 w-2 rounded-full ${hasCompletedTastes(person) ? "bg-herb" : active ? "bg-white/40" : "bg-ink/20"}`}
                        />
                        Person {index + 1}
                        {index === 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${active ? "bg-saffron text-ink" : "bg-saffron/30"}`}
                          >
                            Organizer
                          </span>
                        )}
                        <span className="sr-only">
                          {hasCompletedTastes(person)
                            ? ", tastes complete"
                            : `, ${person.reviewed.length} of ${cuisines.length} cuisines answered`}
                        </span>
                      </button>
                    );
                  })}
                  <span className="ml-auto text-xs font-medium text-ink/50">
                    {people.length}/{maxParticipants} people
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-herb/5 p-4">
                  <p className="text-sm text-ink/65" role="status">
                    {invitesLeft
                      ? `${invitesLeft} spots left. Joining adds a person on this device only.`
                      : `Group is full at ${maxParticipants} people.`}
                  </p>
                  <button
                    type="button"
                    onClick={joinGroup}
                    disabled={invitesLeft === 0}
                    className="rounded-full bg-herb px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-ink/25"
                  >
                    + Join group
                  </button>
                </div>

                {organizerActive && guests.length > 0 ? (
                  <section
                    aria-labelledby="invite-heading"
                    className="mt-4 rounded-[1.5rem] border border-herb/25 bg-herb/5 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3
                          id="invite-heading"
                          className="text-sm font-semibold"
                        >
                          Organizer: guest list
                        </h3>
                      </div>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {guests.map((guest, index) => (
                        <li
                          key={guest.id}
                          className="flex items-center gap-1 rounded-full border border-ink/10 bg-white py-1 pl-3 pr-1 text-sm"
                        >
                          Person {index + 2}
                          <button
                            type="button"
                            onClick={() => removeGuest(guest.id)}
                            aria-label={`Remove Person ${index + 2}`}
                            className="grid h-6 w-6 place-items-center rounded-full text-ink/50 transition hover:bg-tomato/10 hover:text-tomato disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <span aria-hidden>×</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : (
                  <p className="mt-4 rounded-2xl bg-ink/5 px-4 py-3 text-xs text-ink/60">
                    At least two people must join. Select Person 1 to manage the
                    guest list; everyone uses this browser tab.
                  </p>
                )}

                <div className="mt-6 rounded-[1.5rem] bg-cream/70 p-4 sm:p-6">
                  <h3 className="font-display text-2xl font-semibold">
                    Person {activeIndex + 1}
                    {organizerActive && (
                      <span className="ml-2 align-middle text-sm font-sans font-semibold text-ink/50">
                        Organizer
                      </span>
                    )}
                  </h3>

                  <CuisineSwipeDeck
                    key={activePerson.id}
                    person={activePerson}
                    reviewed={activePerson.reviewed}
                    icons={cuisineIcons}
                    onChoose={(cuisine, preference) =>
                      setPreference(activePerson, cuisine, preference)
                    }
                  />

                  <fieldset className="mt-6">
                    <legend className="text-sm font-semibold">
                      Comfortable price per person
                    </legend>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {budgets.map((budget) => (
                        <label
                          key={budget}
                          className="choice cursor-pointer rounded-2xl border border-ink/10 bg-white p-3 text-center transition has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white"
                        >
                          <input
                            type="radio"
                            className="sr-only"
                            name={`budget-${activePerson.id}`}
                            checked={activePerson.budget === budget}
                            onChange={() =>
                              updatePerson(activePerson.id, { budget })
                            }
                          />
                          <span className="block font-display text-xl font-bold">
                            {budget}
                          </span>
                          <span className="block text-xs opacity-70">
                            {budgetLabels[budget]}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="mt-6">
                    <legend className="text-sm font-semibold">
                      Dietary needs
                    </legend>
                    <p className="mt-1 text-xs text-ink/55">
                      Listed for the group to confirm with the restaurant. Menus
                      aren&apos;t verified.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {dietaryNeeds.map((need) => {
                        const checked =
                          activePerson.dietaryNeeds.includes(need);
                        return (
                          <label
                            key={need}
                            className="choice cursor-pointer rounded-full border border-ink/15 bg-white px-3.5 py-2 text-sm font-medium transition has-[:checked]:border-herb has-[:checked]:bg-herb/10 has-[:checked]:text-herb"
                          >
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={checked}
                              onChange={(event) =>
                                updatePerson(activePerson.id, {
                                  dietaryNeeds: event.target.checked
                                    ? [...activePerson.dietaryNeeds, need]
                                    : activePerson.dietaryNeeds.filter(
                                        (item) => item !== need,
                                      ),
                                })
                              }
                            />
                            <span aria-hidden className="mr-1">
                              {checked ? "✓" : "+"}
                            </span>
                            {need}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <label
                    htmlFor={`notes-${activePerson.id}`}
                    className="mt-6 block text-sm font-semibold"
                  >
                    Anything else?
                  </label>
                  <textarea
                    id={`notes-${activePerson.id}`}
                    value={activePerson.notes}
                    maxLength={300}
                    rows={2}
                    placeholder="Outdoor seating, quiet enough to chat..."
                    className="mt-2 w-full resize-y rounded-2xl border border-ink/15 bg-white p-3 placeholder:text-ink/35 focus:border-herb"
                    onChange={(event) =>
                      updatePerson(activePerson.id, {
                        notes: event.target.value,
                      })
                    }
                  />
                  <p className="mt-1 text-xs text-ink/50">
                    Skip names and medical details.
                  </p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="mt-4 text-sm font-medium text-tomato"
                  >
                    {error}
                  </p>
                )}
                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => showStep(1)}
                  >
                    <span aria-hidden>←</span> Back
                  </button>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    {activeIndex < people.length - 1 && (
                      <button
                        type="button"
                        className={secondaryButton}
                        onClick={() => setActiveId(people[activeIndex + 1].id)}
                      >
                        Next: Person {activeIndex + 2}
                      </button>
                    )}
                    <button
                      type="button"
                      className={primaryButton}
                      onClick={buildShortlist}
                    >
                      Build our shortlist <span aria-hidden>→</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {step === 3 && plan && (
              <div className="step-panel space-y-6">
                <section className={card} aria-labelledby="shortlist-heading">
                  <StepHeading
                    number={3}
                    id="shortlist-heading"
                    title="Your shortlist"
                    description={`${formatSchedule(plan.schedule)} in ${plan.area}. Ranked by favorites for ${plan.groupSize} people; anything someone skipped is already gone.`}
                  />
                  {isDemo && (
                    <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-saffron/20 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink">
                      <span aria-hidden>✦</span> Sample data · edit or start
                      your own plan
                    </p>
                  )}
                  {plan.options.length === 0 ? (
                    <div
                      role="status"
                      className="rounded-[1.5rem] bg-cream/70 p-8 text-center"
                    >
                      <span aria-hidden className="text-5xl">
                        🤷
                      </span>
                      <h3 className="mt-3 font-display text-2xl font-semibold">
                        Everything got skipped.
                      </h3>
                      <p className="mx-auto mt-2 max-w-md text-ink/65">
                        Every cuisine was skipped by at least one person. Loosen
                        a few skips and try again.
                      </p>
                      <button
                        type="button"
                        className={`${primaryButton} mt-6`}
                        onClick={() => showStep(2)}
                      >
                        Revisit tastes
                      </button>
                    </div>
                  ) : (
                    <ol className="grid gap-4 md:grid-cols-2">
                      {plan.options.map((option, index) => {
                        const top = index === 0;
                        const tiedAtTop =
                          top && plan.options[1]?.loves === option.loves;
                        return (
                          <li
                            key={option.cuisine}
                            className={`shortlist-option rounded-[1.5rem] border p-5 ${top ? "border-ink bg-gradient-to-br from-ink via-ink to-herb text-white shadow-xl shadow-ink/15 md:col-span-2 md:p-7" : "border-ink/10 bg-cream/60"}`}
                            style={{ animationDelay: `${index * 90}ms` }}
                          >
                            <div
                              className={
                                top
                                  ? "grid h-full gap-6 md:grid-cols-[1fr_0.8fr] md:items-center"
                                  : "flex h-full flex-col"
                              }
                            >
                              <div>
                                <div className="flex items-start justify-between">
                                  <span
                                    aria-hidden
                                    className={top ? "text-6xl" : "text-4xl"}
                                  >
                                    {cuisineIcons[option.cuisine]}
                                  </span>
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${top ? "bg-saffron text-ink" : "bg-white text-ink/70"}`}
                                  >
                                    {top
                                      ? tiedAtTop
                                        ? "Top rank · tied"
                                        : "Most loved"
                                      : `#${index + 1}`}
                                  </span>
                                </div>
                                <h3
                                  className={`mt-4 font-display font-semibold ${top ? "text-3xl sm:text-4xl" : "text-2xl"}`}
                                >
                                  {option.cuisine}
                                </h3>
                                <p
                                  className={`mt-1 text-sm ${top ? "text-white/75" : "text-ink/60"}`}
                                >
                                  {option.loves
                                    ? `${option.loves} of ${plan.groupSize} love it`
                                    : "No one's favorite, no one skipped it"}
                                </p>
                                <div
                                  aria-hidden
                                  className={`mt-3 h-2 overflow-hidden rounded-full ${top ? "bg-white/20" : "bg-ink/10"}`}
                                >
                                  <div
                                    className={`h-full rounded-full ${top ? "bg-saffron" : "bg-herb"}`}
                                    style={{
                                      width: `${(option.loves / plan.groupSize) * 100}%`,
                                    }}
                                  />
                                </div>
                              </div>
                              <div
                                className={
                                  top
                                    ? "flex flex-col justify-center"
                                    : "mt-auto flex flex-col"
                                }
                              >
                                <button
                                  type="button"
                                  disabled={!organizerActive}
                                  aria-pressed={finalChoice === option.cuisine}
                                  onClick={() => {
                                    if (organizerActive)
                                      setFinalChoice(option.cuisine);
                                  }}
                                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${top ? "bg-saffron text-ink hover:bg-white" : "bg-ink text-white"}`}
                                >
                                  {finalChoice === option.cuisine
                                    ? `Chosen: ${option.cuisine}`
                                    : `Choose ${option.cuisine}`}
                                </button>
                                <a
                                  href={option.mapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`mt-4 text-sm font-semibold underline underline-offset-4 ${top ? "text-white" : ""}`}
                                >
                                  Browse places on Maps{" "}
                                  <span aria-hidden>↗</span>
                                  <span className="sr-only">
                                    {" "}
                                    (opens in a new tab)
                                  </span>
                                </a>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  <p className="mt-4 text-xs text-ink/50">
                    Maps links search Google for the cuisine, price range, and
                    area only. Results aren&apos;t verified for price, hours, or
                    dietary needs.
                  </p>
                  {plan.options.length > 0 && (
                    <div className="mt-4 rounded-2xl bg-cream/70 p-4 text-sm">
                      <p>
                        The organizer chooses any shortlisted cuisine. Equal
                        favorites use the fixed cuisine order, not a group
                        consensus.
                      </p>
                      {!organizerActive && (
                        <button
                          type="button"
                          className={`${secondaryButton} mt-3`}
                          onClick={() => setActiveId(organizer.id)}
                        >
                          Return to organizer
                        </button>
                      )}
                    </div>
                  )}
                </section>

                {finalOption && (
                  <section
                    role="status"
                    className="final-reveal relative overflow-hidden rounded-[2rem] bg-herb p-8 text-white sm:p-10"
                  >
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-saffron/40 blur-3xl"
                    />
                    <div className="relative">
                      <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">
                        It&apos;s decided
                      </p>
                      <div className="mt-3 flex items-center gap-4">
                        <span aria-hidden className="text-6xl">
                          {cuisineIcons[finalOption.cuisine]}
                        </span>
                        <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                          {finalOption.cuisine} it is!
                        </h2>
                      </div>
                      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 font-semibold">
                        <span aria-hidden>🗓️</span>{" "}
                        {formatSchedule(plan.schedule)} · {plan.area}
                      </p>
                      <p className="mt-4 max-w-xl text-white/85">
                        Pick a specific spot together and call ahead to confirm
                        they&apos;re open then, plus
                        {plan.dietaryNeeds.length
                          ? ` ${plan.dietaryNeeds.join(", ")} options, `
                          : " "}
                        prices, and seating for {plan.groupSize}.
                      </p>
                      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                        <button
                          type="button"
                          onClick={downloadCalendar}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-saffron px-5 py-3.5 font-semibold text-ink transition hover:-translate-y-0.5"
                        >
                          <span aria-hidden>＋</span> Add to calendar (.ics)
                        </button>
                        <a
                          href={finalOption.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 font-semibold text-herb transition hover:-translate-y-0.5"
                        >
                          Find {finalOption.cuisine} places on Maps{" "}
                          <span aria-hidden>↗</span>
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      </div>
                    </div>
                  </section>
                )}

                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => showStep(2)}
                >
                  <span aria-hidden>←</span> Edit tastes
                </button>
              </div>
            )}
          </div>

          <aside
            aria-label="Group snapshot"
            className="space-y-4 lg:sticky lg:top-24"
          >
            <div className="rounded-[2rem] border border-ink/10 bg-white p-6 shadow-[0_24px_60px_-42px_rgba(28,25,23,0.55)]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold">
                  Group snapshot
                </h2>
                {isDemo && (
                  <span className="rounded-full bg-saffron/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink">
                    Demo
                  </span>
                )}
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  ["Area", area.trim() || "Not set yet"],
                  ["When", when ?? "Not set yet"],
                  [
                    "People",
                    `${people.length} · ${readyCount} tastes complete`,
                  ],
                  [
                    "Guests",
                    `${guests.length} joined · ${invitesLeft} spots left`,
                  ],
                  [
                    "Price",
                    `${groupBudget} · ${budgetLabels[groupBudget].toLowerCase()}`,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-ink/55">{label}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-ink/45">
                Price uses the lowest range anyone picked.
              </p>
              <div className="mt-5 border-t border-ink/10 pt-4">
                <h3 className="text-sm font-semibold">
                  Confirm with the restaurant
                </h3>
                {groupNeeds.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {groupNeeds.map((need) => (
                      <li
                        key={need}
                        className="rounded-full bg-herb/10 px-3 py-1 text-xs font-semibold text-herb"
                      >
                        {need}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-ink/55">
                    No dietary needs added yet.
                  </p>
                )}
                {groupNotes.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-sm text-ink/70">
                    {groupNotes.map((note) => (
                      <li key={note.person}>
                        <span className="font-semibold">
                          Person {note.person}:
                        </span>{" "}
                        {note.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-saffron/60 bg-saffron/15 p-5 text-sm">
              <p className="font-semibold">Allergies are serious.</p>
              <p className="mt-1 text-ink/70">
                Table Sync doesn&apos;t check menus. Always confirm allergens
                and dietary needs directly with the restaurant.
              </p>
            </div>
            <p className="px-2 text-xs text-ink/50">
              Everything stays in this browser tab and clears on refresh.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
