import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getFieldErrors, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Field from "../../components/form/Field.jsx";
import { formatDate } from "../../format.js";

const GuardianSection = ({ guardians, onChanged }) => {
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [revokingLink, setRevokingLink] = useState(null);
  const [revoking, setRevoking] = useState(false);

  const activeLinks = guardians.filter((link) => link.status === "active");
  const revokedLinks = guardians.filter((link) => link.status === "revoked");

  const handleGrant = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    try {
      const { message } = await api.post("/api/classes/guardians", { email, label });
      toast.success(message);
      setEmail("");
      setLabel("");
      await onChanged();
    } catch (error) {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) setErrors(fields);
      else showError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revokingLink) return;
    setRevoking(true);
    try {
      const { message } = await api.delete(`/api/classes/guardians/${revokingLink._id}`);
      toast.success(message);
      setRevokingLink(null);
      await onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <section aria-label="Guardian access">
      <div className="classes-section-head">
        <h2>Guardian Access</h2>
      </div>
      <p className="classes-muted" style={{ marginBottom: 20 }}>
        Authorize an existing account by email to view your batches, class schedule, attendance,
        demo fee ledger, progress and average quiz and assignment scores. Access is read-only.
        They sign in with their own
        account, and you can revoke access at any time.
      </p>

      <form className="classes-panel form" onSubmit={handleGrant}>
        <h3>Authorize a guardian account</h3>
        <div className="form-row">
          <Field
            label="Guardian account email"
            hint="Must belong to an already-registered account"
            error={errors.email}
          >
            {(field) => (
              <input
                {...field}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guardian@example.com"
                required
              />
            )}
          </Field>
          <Field label="Relationship label (optional)" error={errors.label}>
            {(field) => (
              <input
                {...field}
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Mother, Father, Guardian"
                maxLength={60}
              />
            )}
          </Field>
        </div>
        <button type="submit" className="btn btn-sm" disabled={submitting}>
          {submitting ? "Granting..." : "Grant read-only access"}
        </button>
      </form>

      <h3 style={{ fontSize: 24, marginBottom: 8 }}>Active guardians</h3>
      {activeLinks.length === 0 ? (
        <p className="classes-empty">No guardian accounts currently have access to your records.</p>
      ) : (
        <div className="classes-guardian-list">
          {activeLinks.map((link) => (
            <div key={link._id} className="classes-guardian-row">
              <div>
                <strong>{link.guardian.name}</strong>{" "}
                {link.label && <span className="classes-badge">{link.label}</span>}
                <div className="classes-muted">
                  {link.guardian.email} · Granted {formatDate(link.createdAt)} · Read-only
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setRevokingLink(link)}
              >
                Revoke access
              </button>
            </div>
          ))}
        </div>
      )}

      {revokedLinks.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <h3 style={{ fontSize: 20, marginBottom: 8, color: "var(--soft)" }}>Revoked links</h3>
          <div className="classes-guardian-list">
            {revokedLinks.map((link) => (
              <div key={link._id} className="classes-guardian-row">
                <div>
                  <span>{link.guardian.name}</span>{" "}
                  <span className="classes-badge classes-badge-muted">Revoked</span>
                  <div className="classes-muted">
                    {link.guardian.email}
                    {link.revokedAt ? ` · Revoked ${formatDate(link.revokedAt)}` : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={revokingLink !== null}
        title={revokingLink ? `Revoke access for ${revokingLink.guardian.name}?` : ""}
        confirmLabel="Revoke access"
        danger
        busy={revoking}
        onConfirm={confirmRevoke}
        onCancel={() => setRevokingLink(null)}
      >
        <p>
          {revokingLink?.guardian.name} will immediately lose read-only access to your schedule,
          attendance, fee ledger, and progress reports.
        </p>
      </ConfirmDialog>
    </section>
  );
};

GuardianSection.propTypes = {
  guardians: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      label: PropTypes.string,
      status: PropTypes.string.isRequired,
      createdAt: PropTypes.string,
      revokedAt: PropTypes.string,
      guardian: PropTypes.shape({
        _id: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        email: PropTypes.string.isRequired,
      }).isRequired,
    })
  ).isRequired,
  onChanged: PropTypes.func.isRequired,
};

export default GuardianSection;
