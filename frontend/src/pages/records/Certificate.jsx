import { useCallback, useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { getErrorMessage } from "../../api.js";
import Sheet from "../../components/book/Sheet.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { server, siteName } from "../../config.js";
import { formatDate, formatDuration } from "../../format.js";
import { usePageTitle } from "../../usePageTitle.js";
import CompletionStamp from "./CompletionStamp.jsx";
import "./records.css";

const normalizeInput = (value) => value.trim().toUpperCase().replace(/\s+/g, "");

const Certificate = () => {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();
  const { isAuth } = UserData();
  const inputId = useId();

  const [lookupInput, setLookupInput] = useState(routeCode ?? "");
  const [inputError, setInputError] = useState("");
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(Boolean(routeCode));
  const [error, setError] = useState("");
  const requestId = useRef(0);

  usePageTitle(
    certificate ? `Certificate — ${certificate.courseTitle}` : "Certificate verification"
  );

  const loadCertificate = useCallback(async (rawCode) => {
    const normalized = normalizeInput(rawCode ?? "");
    if (!normalized) {
      setCertificate(null);
      setError("");
      setLoading(false);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    setError("");
    setCertificate(null);

    try {
      // Public endpoint: do not attach login credentials or trigger session-end handlers.
      const { data } = await axios.get(
        `${server}/api/certificates/${encodeURIComponent(normalized)}`
      );
      if (id !== requestId.current) return;
      setCertificate(data.certificate);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLookupInput(routeCode ?? "");
    setInputError("");
    loadCertificate(routeCode);
  }, [routeCode, loadCertificate]);

  const handleVerifySubmit = (event) => {
    event.preventDefault();
    const normalized = normalizeInput(lookupInput);
    if (!normalized) {
      setInputError("Enter a certificate ID to verify.");
      return;
    }
    setInputError("");
    if (normalizeInput(routeCode ?? "") === normalized) {
      loadCertificate(normalized);
    } else {
      navigate(`/certificates/${encodeURIComponent(normalized)}`);
    }
  };

  const copyText = async (text, successMessage) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        toast.success(successMessage);
        return;
      }
      toast.error("Copy is not available in this browser");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="container page records-page">
      <div className="page-head no-print">
        <h1>Certificate verification</h1>
        <div className="records-actions">
          {isAuth && <Link to="/passport" className="btn btn-plain">Reading passport</Link>}
          <Link to="/courses" className="btn btn-plain">Courses</Link>
        </div>
      </div>

      <section className="certificate-lookup no-print" aria-label="Verify certificate by ID">
        <form className="certificate-lookup-form" onSubmit={handleVerifySubmit} noValidate>
          <div className="certificate-lookup-field">
            <label htmlFor={inputId}>Certificate ID</label>
            <input
              id={inputId}
              type="text"
              value={lookupInput}
              onChange={(event) => {
                setLookupInput(event.target.value);
                if (inputError) setInputError("");
              }}
              placeholder="CERT-XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck="false"
            />
          </div>
          <button type="submit" className="btn">Verify</button>
        </form>
        {inputError && (
          <p className="certificate-lookup-error" role="alert">
            {inputError}
          </p>
        )}
      </section>

      {loading && (
        <p className="no-print" role="status">Checking certificate...</p>
      )}

      {!loading && error && (
        <div className="no-print" role="alert">
          <p>{error}</p>
          {routeCode && (
            <button
              type="button"
              className="btn"
              onClick={() => loadCertificate(routeCode)}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {!loading && !error && !certificate && (
        <div className="no-print">
          <Sheet>
            <h2>Verify a completion certificate</h2>
            <p className="passport-summary-note">
              Every completed course on {siteName} can be issued a unique opaque certificate ID.
              Enter an ID above to confirm the recipient, course, instructor, and date of completion.
            </p>
          </Sheet>
        </div>
      )}

      {!loading && certificate && (
        <>
          <div className="certificate-toolbar no-print">
            <span className="certificate-verified-pill" role="status">
              Verified record · {certificate.code}
            </span>
            <div className="records-actions">
              <button
                type="button"
                className="btn"
                onClick={() => window.print()}
              >
                Print / Save PDF
              </button>
              <button
                type="button"
                className="btn btn-plain"
                onClick={() => copyText(certificate.code, "Certificate ID copied")}
              >
                Copy ID
              </button>
              <button
                type="button"
                className="btn btn-plain"
                onClick={() => copyText(window.location.href, "Verification link copied")}
              >
                Copy link
              </button>
            </div>
          </div>

          <section className="certificate-stage" aria-label="Certificate of completion">
            <article className="certificate-sheet">
              <div className="certificate-frame">
                <div className="certificate-inner-rule" aria-hidden="true" />
                <p className="certificate-brand">{siteName} Library Archive</p>
                <h2 className="certificate-heading">Certificate of Completion</h2>
                <p className="certificate-lead">This certifies that</p>
                <p className="certificate-recipient">{certificate.recipientName}</p>
                <p className="certificate-lead">has completed the course</p>
                <h3 className="certificate-course-title">{certificate.courseTitle}</h3>
                <p className="certificate-course-meta">
                  {certificate.courseCategory}
                  {certificate.courseDuration ? ` · ${formatDuration(certificate.courseDuration)}` : ""}
                  {` · ${certificate.lessonCount} ${certificate.lessonCount === 1 ? "lesson" : "lessons"}`}
                </p>

                <div className="certificate-signatures">
                  <div className="certificate-sign-block">
                    <span className="certificate-signature-script">{certificate.instructorName}</span>
                    <span className="certificate-sign-label">Instructor</span>
                  </div>

                  <CompletionStamp
                    variant="paper"
                    label="Verified"
                    detail={formatDate(certificate.issuedAt)}
                  />

                  <div className="certificate-sign-block">
                    <span className="certificate-date-value">{formatDate(certificate.issuedAt)}</span>
                    <span className="certificate-sign-label">Date Issued</span>
                  </div>
                </div>

                {!certificate.allCurrentLessonsCompleted && (
                  <p className="certificate-curriculum-note">
                    Issued upon completing {certificate.lessonCount}{" "}
                    {certificate.lessonCount === 1 ? "lesson" : "lessons"}. The course currently lists{" "}
                    {certificate.currentLessonCount}{" "}
                    {certificate.currentLessonCount === 1 ? "lesson" : "lessons"}.
                  </p>
                )}

                <footer className="certificate-footer-meta">
                  <span>
                    Certificate ID: <strong className="records-code">{certificate.code}</strong>
                  </span>
                  <Link to={`/courses/${certificate.courseId}`} className="no-print">
                    View course page
                  </Link>
                </footer>
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  );
};

export default Certificate;
