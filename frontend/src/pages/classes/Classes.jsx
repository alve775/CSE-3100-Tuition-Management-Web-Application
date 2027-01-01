import { useCallback, useEffect, useRef, useState } from "react";
import { api, getErrorMessage } from "../../api.js";
import Sheet from "../../components/book/Sheet.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import BatchManager from "./BatchManager.jsx";
import FeeLedgerSection from "./FeeLedgerSection.jsx";
import GuardianSection from "./GuardianSection.jsx";
import ReportsSection from "./ReportsSection.jsx";
import ScheduleSection from "./ScheduleSection.jsx";
import { countLabel } from "./classesFormat.js";
import "./classes.css";

const MANAGE_TABS = [
  { id: "batches", label: "Batches & Roster" },
  { id: "schedule", label: "Schedule & Attendance" },
  { id: "fees", label: "Fee Ledger (Demo)" },
  { id: "reports", label: "Student Reports" },
];

const STUDENT_TABS = [
  { id: "schedule", label: "Batches & Schedule" },
  { id: "fees", label: "Fee Ledger (Demo)" },
  { id: "reports", label: "My Reports" },
  { id: "guardians", label: "Guardian Access" },
];

const GUARDIAN_TABS = [
  { id: "schedule", label: "Schedule & Attendance" },
  { id: "fees", label: "Fee Ledger (Demo)" },
  { id: "reports", label: "Progress & Attendance" },
];

const Classes = () => {
  const { user } = UserData();
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");
  const [perspective, setPerspective] = useState(null);
  const [tab, setTab] = useState(null);
  const [selectedWardId, setSelectedWardId] = useState("");
  const heading = useRef(null);
  usePageTitle("Classes");

  const loadOverview = useCallback(async () => {
    setError("");
    try {
      const data = await api.get("/api/classes/overview");
      setOverview(data);

      // Pick a sensible default perspective on first load or if previous one became unavailable
      setPerspective((prev) => {
        if (prev === "manage" && data.canManage) return prev;
        if (prev === "guardian" && data.wards.length > 0) return prev;
        if (prev === "student") return prev;
        if (data.canManage) return "manage";
        if (data.myBatches.length === 0 && data.wards.length > 0) return "guardian";
        return "student";
      });

      setSelectedWardId((prev) => {
        if (prev && data.wards.some((w) => w.student._id === prev)) return prev;
        return data.wards[0]?.student._id ?? "";
      });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const tabsForPerspective =
    perspective === "manage"
      ? MANAGE_TABS
      : perspective === "guardian"
        ? GUARDIAN_TABS
        : STUDENT_TABS;

  const activeTab = tabsForPerspective.some((t) => t.id === tab) ? tab : tabsForPerspective[0].id;

  const switchPerspective = (next) => {
    setPerspective(next);
    const nextTabs =
      next === "manage" ? MANAGE_TABS : next === "guardian" ? GUARDIAN_TABS : STUDENT_TABS;
    setTab(nextTabs[0].id);
  };

  const tryAgain = () => {
    heading.current?.focus();
    loadOverview();
  };

  const activeWard = overview?.wards.find((w) => w.student._id === selectedWardId) ?? null;

  let content;
  if (error) {
    content = (
      <div role="alert">
        <p>Classes could not be loaded. {error}</p>
        <button type="button" className="btn" onClick={tryAgain}>
          Try again
        </button>
      </div>
    );
  } else if (!overview) {
    content = <p role="status">Loading classes...</p>;
  } else {
    const perspectives = [
      overview.canManage && { id: "manage", label: "Manage Classes" },
      { id: "student", label: "My Classes" },
      overview.wards.length > 0 && {
        id: "guardian",
        label: `Guardian View (${overview.wards.length})`,
      },
    ].filter(Boolean);

    content = (
      <>
        {perspectives.length > 1 && (
          <div className="classes-perspectives" role="group" aria-label="Classes view">
            {perspectives.map((item) => (
              <button
                key={item.id}
                type="button"
                className="classes-pill-btn"
                aria-pressed={perspective === item.id}
                onClick={() => switchPerspective(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <Sheet>
          {perspective === "guardian" && activeWard && (
            <div className="classes-guardian-bar" role="status">
              <div>
                <strong>Read-only guardian view</strong> — viewing{" "}
                <strong>{activeWard.student.name}</strong>
                {activeWard.label ? ` (${activeWard.label})` : ""}
              </div>
              {overview.wards.length > 1 && (
                <div className="classes-ward-picker">
                  <label htmlFor="guardian-ward-select">Student</label>
                  <select
                    id="guardian-ward-select"
                    value={selectedWardId}
                    onChange={(e) => setSelectedWardId(e.target.value)}
                  >
                    {overview.wards.map((ward) => (
                      <option key={ward._id} value={ward.student._id}>
                        {ward.student.name} ({ward.student.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="classes-tabs" role="tablist" aria-label="Classes sections">
            {tabsForPerspective.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className="classes-tab"
                aria-selected={activeTab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {perspective === "manage" && activeTab === "batches" && (
            <BatchManager
              courses={overview.managedCourses}
              batches={overview.managedBatches}
              onChanged={loadOverview}
            />
          )}

          {perspective === "manage" && activeTab === "schedule" && (
            <ScheduleSection
              scope="manage"
              batches={overview.managedBatches}
              defaultDate={overview.today}
            />
          )}

          {perspective === "manage" && activeTab === "fees" && (
            <FeeLedgerSection
              scope="manage"
              batches={overview.managedBatches}
              defaultMonth={overview.today}
            />
          )}

          {perspective === "manage" && activeTab === "reports" && (
            <ReportsSection scope="manage" batches={overview.managedBatches} />
          )}

          {perspective === "student" && activeTab === "schedule" && (
            <>
              <section aria-label="My enrolled batches" style={{ marginBottom: 32 }}>
                <div className="classes-section-head">
                  <h2>My Batches</h2>
                </div>
                {overview.myBatches.length === 0 ? (
                  <p className="classes-empty">
                    You have not been assigned to a class batch yet. Once an instructor adds you to
                    a batch for an enrolled course, your classroom and schedule will appear here.
                  </p>
                ) : (
                  <div className="classes-card-grid">
                    {overview.myBatches.map((batch) => (
                      <article key={batch._id} className="classes-card">
                        <div className="classes-card-meta">
                          <span className="classes-badge classes-badge-navy">
                            {batch.classroom}
                          </span>
                          <span>{batch.course?.title}</span>
                        </div>
                        <h3>{batch.name}</h3>
                        {batch.description && (
                          <p className="classes-muted">{batch.description}</p>
                        )}
                        <p className="classes-card-meta">
                          <span>Teacher: {batch.course?.createdBy}</span>
                          <span>{countLabel(batch.memberCount, "student", "students")}</span>
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
              <ScheduleSection
                scope="student"
                batches={overview.myBatches}
                defaultDate={overview.today}
              />
            </>
          )}

          {perspective === "student" && activeTab === "fees" && (
            <FeeLedgerSection
              scope="student"
              batches={overview.myBatches}
              defaultMonth={overview.today}
            />
          )}

          {perspective === "student" && activeTab === "reports" && (
            <ReportsSection scope="student" batches={overview.myBatches} />
          )}

          {perspective === "student" && activeTab === "guardians" && (
            <GuardianSection guardians={overview.guardians} onChanged={loadOverview} />
          )}

          {perspective === "guardian" && activeWard && activeTab === "schedule" && (
            <>
              <section aria-label="Student enrolled batches" style={{ marginBottom: 32 }}>
                <div className="classes-section-head">
                  <h2>{activeWard.student.name}&rsquo;s Batches</h2>
                </div>
                {(activeWard.batches ?? []).length === 0 ? (
                  <p className="classes-empty">
                    {activeWard.student.name} is not assigned to any class batches yet.
                  </p>
                ) : (
                  <div className="classes-card-grid">
                    {(activeWard.batches ?? []).map((batch) => (
                      <article key={batch._id} className="classes-card">
                        <div className="classes-card-meta">
                          <span className="classes-badge classes-badge-navy">
                            {batch.classroom}
                          </span>
                          <span>{batch.course?.title}</span>
                        </div>
                        <h3>{batch.name}</h3>
                        {batch.description && (
                          <p className="classes-muted">{batch.description}</p>
                        )}
                        <p className="classes-card-meta">
                          <span>Teacher: {batch.course?.createdBy}</span>
                          <span>{countLabel(batch.memberCount, "student", "students")}</span>
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
              <ScheduleSection
                key={activeWard.student._id}
                scope="guardian"
                batches={activeWard.batches ?? []}
                studentId={activeWard.student._id}
                defaultDate={overview.today}
              />
            </>
          )}

          {perspective === "guardian" && activeWard && activeTab === "fees" && (
            <FeeLedgerSection
              key={activeWard.student._id}
              scope="guardian"
              batches={activeWard.batches ?? []}
              studentId={activeWard.student._id}
              defaultMonth={overview.today}
            />
          )}

          {perspective === "guardian" && activeWard && activeTab === "reports" && (
            <ReportsSection
              key={activeWard.student._id}
              scope="guardian"
              batches={activeWard.batches ?? []}
              studentId={activeWard.student._id}
            />
          )}
        </Sheet>
      </>
    );
  }

  return (
    <div className="container page classes-page">
      <div className="page-head">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            Classes
          </h1>
          <p className="classes-subtitle">
            {user?.role === "admin" || user?.role === "instructor"
              ? "Manage course batches, classrooms, dated schedules, attendance, manual demo fee records, and student reports."
              : "View your class batches, schedule, attendance, manual demo fee ledger, progress reports, and guardian access."}
          </p>
        </div>
      </div>
      {content}
    </div>
  );
};

export default Classes;
