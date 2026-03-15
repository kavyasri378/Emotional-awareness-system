"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import {
  buildTeacherRoute,
  generateRoomCode,
  normalizeRoomCode,
} from "@/utils/classroomRouting";

export default function CreateClassPage() {
  const router = useRouter();
  const [classTitle, setClassTitle] = useState("AI Smart Classroom");
  const [teacherName, setTeacherName] = useState("");
  const [classCode, setClassCode] = useState(generateRoomCode());
  const [error, setError] = useState<string | null>(null);

  const handleCreate = () => {
    const title = classTitle.trim() || "Smart Classroom";
    const name = teacherName.trim();
    const room = normalizeRoomCode(classCode);

    if (!name) {
      setError("Teacher name is required.");
      return;
    }

    if (!room) {
      setError("Class code is required.");
      return;
    }

    setError(null);
    router.push(buildTeacherRoute(room, name, title));
  };

  return (
    <AppShell
      eyebrow="Teacher Setup"
      title="Create Class"
      subtitle="Set details and continue."
    >
      <section className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
        <article className="app-card p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-tight">Class Configuration</h2>
          <div className="mt-5 grid gap-4">
            <Field
              label="Class Title"
              hint="Shown in dashboard."
            >
              <input
                value={classTitle}
                onChange={(event) => setClassTitle(event.target.value)}
                className="form-input"
                placeholder="AI Smart Classroom"
              />
            </Field>

            <Field
              label="Teacher Name"
              hint="Visible in session."
            >
              <input
                value={teacherName}
                onChange={(event) => setTeacherName(event.target.value)}
                className="form-input"
                placeholder="Enter your name"
              />
            </Field>

            <Field
              label="Class Code"
              hint="Share with students."
            >
              <div className="grid gap-2 sm:grid-cols-[1fr,auto]">
                <input
                  value={classCode}
                  onChange={(event) => setClassCode(event.target.value)}
                  className="form-input font-mono"
                  placeholder="class-abc123"
                />
                <button
                  type="button"
                  onClick={() => setClassCode(generateRoomCode())}
                  className="btn-neutral btn-compact text-[0.68rem] font-bold uppercase tracking-wide"
                >
                  Regenerate
                </button>
              </div>
            </Field>

            {error ? (
              <div className="rounded-lg border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-3 py-2 text-sm text-[color:var(--danger)]">
                {error}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleCreate}
                className="btn-primary"
              >
                Enter Teacher Dashboard
              </button>
            </div>
          </div>
        </article>

        <article className="app-card p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-tight">Quick Notes</h2>
          <ul className="mt-4 grid gap-2 text-sm text-[var(--muted-foreground)]">
            <li className="app-card-soft flex items-start gap-3 px-3 py-3">
              <span className="brand-chip mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">
                1
              </span>
              <span>Share class code before session.</span>
            </li>
            <li className="app-card-soft flex items-start gap-3 px-3 py-3">
              <span className="brand-chip mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">
                2
              </span>
              <span>Export PDF after stopping class.</span>
            </li>
          </ul>
        </article>
      </section>
    </AppShell>
  );
}

type FieldProps = {
  label: string;
  hint?: string;
  children: React.ReactNode;
};

function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-[var(--muted-foreground)]">{label}</span>
      {hint ? <span className="-mt-0.5 text-xs text-[var(--muted-foreground)]">{hint}</span> : null}
      {children}
    </label>
  );
}
