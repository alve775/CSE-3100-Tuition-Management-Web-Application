import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getErrorMessage, getFieldErrors, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Field from "../../components/form/Field.jsx";
import { formatPrice } from "../../format.js";
import {
  currentMonthIso,
  feeStatusLabel,
  formatBillingMonth,
  formatIsoDate,
} from "./classesFormat.js";

const FEE_BADGE_CLASS = {
  paid: "classes-badge-good",
  partial: "classes-badge-warn",
  unpaid: "classes-badge-danger",
  waived: "classes-badge-muted",
};

const emptyFeeForm = (batches, defaultMonth) => {
  const firstBatch = batches[0];
  return {
    batchId: firstBatch?._id ?? "",
    studentId: firstBatch?.members?.[0]?._id ?? "",
    month: currentMonthIso(defaultMonth),
    amount: "",
    status: "unpaid",
    paidAmount: "0",
    dueDate: "",
    paidDate: "",
    note: "",
  };
};

const syncPaidAmount = (nextStatus, amount, currentPaid) => {
  if (nextStatus === "paid") return amount;
  if (nextStatus === "unpaid" || nextStatus === "waived") return "0";
  return currentPaid;
};

const FeeLedgerSection = ({ scope, batches, studentId, defaultMonth }) => {
  const isManage = scope === "manage";
  const [records, setRecords] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [batchFilter, setBatchFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(() => emptyFeeForm(batches, defaultMonth));
  const [createErrors, setCreateErrors] = useState({});
  const [creating, setCreating] = useState(false);

  const [editingRecord, setEditingRecord] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingRecord, setDeletingRecord] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadFees = useCallback(async () => {
    if (scope === "guardian" && !studentId) {
      setRecords([]);
      setSummary({ totalAmount: 0, totalPaid: 0, totalBalance: 0 });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ scope });
    if (batchFilter) params.set("batchId", batchFilter);
    if (/^\d{4}-\d{2}$/.test(monthFilter.trim())) params.set("month", monthFilter.trim());
    if (scope === "guardian" && studentId) params.set("studentId", studentId);

    try {
      const data = await api.get(`/api/classes/fees?${params.toString()}`);
      setRecords(data.records ?? []);
      setSummary(data.summary ?? { totalAmount: 0, totalPaid: 0, totalBalance: 0 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [scope, batchFilter, monthFilter, studentId]);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const openCreate = () => {
    setCreateForm(emptyFeeForm(batches, defaultMonth));
    setCreateErrors({});
    setShowCreate(true);
  };

  const selectedBatch = batches.find((b) => b._id === createForm.batchId);
  const selectableStudents = selectedBatch?.members ?? [];

  const handleBatchChange = (nextBatchId) => {
    const nextBatch = batches.find((b) => b._id === nextBatchId);
    setCreateForm((prev) => ({
      ...prev,
      batchId: nextBatchId,
      studentId: nextBatch?.members?.[0]?._id ?? "",
    }));
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateErrors({});
    try {
      const { batchId, ...payload } = createForm;
      const { message } = await api.post(`/api/classes/batches/${batchId}/fees`, payload);
      toast.success(message);
      setShowCreate(false);
      await loadFees();
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length > 0) setCreateErrors(fields);
      else showError(err);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (record) => {
    setEditingRecord(record);
    setEditForm({
      amount: String(record.amount),
      status: record.status,
      paidAmount: String(record.paidAmount),
      dueDate: record.dueDate ?? "",
      paidDate: record.paidDate ?? "",
      note: record.note ?? "",
    });
    setEditErrors({});
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    setSavingEdit(true);
    setEditErrors({});
    try {
      const { message } = await api.put(`/api/classes/fees/${editingRecord._id}`, editForm);
      toast.success(message);
      setEditingRecord(null);
      setEditForm(null);
      await loadFees();
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length > 0) setEditErrors(fields);
      else showError(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingRecord) return;
    setDeleting(true);
    try {
      const { message } = await api.delete(`/api/classes/fees/${deletingRecord._id}`);
      toast.success(message);
      if (editingRecord?._id === deletingRecord._id) setEditingRecord(null);
      setDeletingRecord(null);
      await loadFees();
    } catch (err) {
      showError(err);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-label="Monthly fee record ledger">
      <div className="classes-section-head">
        <h2>Monthly Fee Ledger (Manual Demo)</h2>
        {isManage && batches.length > 0 && !showCreate && (
          <button type="button" className="btn btn-sm" onClick={openCreate}>
            Add demo fee record
          </button>
        )}
      </div>

      <p className="classes-demo-notice">
        <strong>Manual demo entries only.</strong> No payment gateway is connected.
        Waived fees are excluded from totals.
      </p>

      {isManage && showCreate && (
        <form className="classes-panel form" onSubmit={handleCreate}>
          <h3>Add manual demo fee record</h3>
          <div className="form-row">
            <Field label="Batch" error={createErrors.batchId}>
              {(field) => (
                <select
                  {...field}
                  value={createForm.batchId}
                  onChange={(e) => handleBatchChange(e.target.value)}
                  required
                >
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} — {b.course?.title}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Student" error={createErrors.studentId}>
              {(field) => (
                <select
                  {...field}
                  value={createForm.studentId}
                  onChange={(e) => setCreateForm((p) => ({ ...p, studentId: e.target.value }))}
                  required
                  disabled={selectableStudents.length === 0}
                >
                  {selectableStudents.length === 0 ? (
                    <option value="">No students in this batch yet</option>
                  ) : (
                    selectableStudents.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.email})
                      </option>
                    ))
                  )}
                </select>
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Billing month (YYYY-MM)" hint="e.g. 2027-01" error={createErrors.month}>
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={createForm.month}
                  onChange={(e) => setCreateForm((p) => ({ ...p, month: e.target.value }))}
                  placeholder="2027-01"
                  required
                />
              )}
            </Field>
            <Field label="Monthly fee amount (৳)" error={createErrors.amount}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  min="0"
                  step="0.01"
                  value={createForm.amount}
                  onChange={(e) => {
                    const amount = e.target.value;
                    setCreateForm((p) => ({
                      ...p,
                      amount,
                      paidAmount:
                        p.status === "paid" ? amount : p.paidAmount,
                    }));
                  }}
                  required
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Status" error={createErrors.status}>
              {(field) => (
                <select
                  {...field}
                  value={createForm.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setCreateForm((p) => ({
                      ...p,
                      status: nextStatus,
                      paidAmount: syncPaidAmount(nextStatus, p.amount, p.paidAmount),
                    }));
                  }}
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="waived">Waived</option>
                </select>
              )}
            </Field>
            <Field label="Recorded paid amount (৳)" error={createErrors.paidAmount}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  min="0"
                  step="0.01"
                  value={createForm.paidAmount}
                  onChange={(e) => setCreateForm((p) => ({ ...p, paidAmount: e.target.value }))}
                  required
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Due date (optional)" error={createErrors.dueDate}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={createForm.dueDate}
                  onChange={(e) => setCreateForm((p) => ({ ...p, dueDate: e.target.value }))}
                />
              )}
            </Field>
            <Field label="Paid date (optional)" error={createErrors.paidDate}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={createForm.paidDate}
                  onChange={(e) => setCreateForm((p) => ({ ...p, paidDate: e.target.value }))}
                />
              )}
            </Field>
          </div>
          <Field label="Manual demo note (optional)" error={createErrors.note}>
            {(field) => (
              <input
                {...field}
                type="text"
                value={createForm.note}
                onChange={(e) => setCreateForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="e.g. Cash receipt #14 (demo)"
                maxLength={500}
              />
            )}
          </Field>
          <div className="classes-form-actions">
            <button
              type="submit"
              className="btn btn-sm"
              disabled={creating || selectableStudents.length === 0}
            >
              {creating ? "Saving..." : "Save demo record"}
            </button>
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isManage && editingRecord && editForm && (
        <form className="classes-panel form" onSubmit={handleSaveEdit}>
          <h3>
            Edit demo fee record: {editingRecord.student?.name} (
            {formatBillingMonth(editingRecord.month)})
          </h3>
          <div className="form-row">
            <Field label="Monthly fee amount (৳)" error={editErrors.amount}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.amount}
                  onChange={(e) => {
                    const amount = e.target.value;
                    setEditForm((p) => ({
                      ...p,
                      amount,
                      paidAmount: p.status === "paid" ? amount : p.paidAmount,
                    }));
                  }}
                  required
                />
              )}
            </Field>
            <Field label="Status" error={editErrors.status}>
              {(field) => (
                <select
                  {...field}
                  value={editForm.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setEditForm((p) => ({
                      ...p,
                      status: nextStatus,
                      paidAmount: syncPaidAmount(nextStatus, p.amount, p.paidAmount),
                    }));
                  }}
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="waived">Waived</option>
                </select>
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Recorded paid amount (৳)" error={editErrors.paidAmount}>
              {(field) => (
                <input
                  {...field}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.paidAmount}
                  onChange={(e) => setEditForm((p) => ({ ...p, paidAmount: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field label="Manual demo note (optional)" error={editErrors.note}>
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={editForm.note}
                  onChange={(e) => setEditForm((p) => ({ ...p, note: e.target.value }))}
                  maxLength={500}
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Due date (optional)" error={editErrors.dueDate}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) => setEditForm((p) => ({ ...p, dueDate: e.target.value }))}
                />
              )}
            </Field>
            <Field label="Paid date (optional)" error={editErrors.paidDate}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={editForm.paidDate}
                  onChange={(e) => setEditForm((p) => ({ ...p, paidDate: e.target.value }))}
                />
              )}
            </Field>
          </div>
          <div className="classes-form-actions">
            <button type="submit" className="btn btn-sm" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Update record"}
            </button>
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => {
                setEditingRecord(null);
                setEditForm(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {summary && (
        <div className="classes-stats">
          <div className="classes-stat">
            <span>Total after waivers</span>
            <strong>{summary.totalAmount === 0 ? "৳ 0" : formatPrice(summary.totalAmount)}</strong>
          </div>
          <div className="classes-stat">
            <span>Marked paid</span>
            <strong>{summary.totalPaid === 0 ? "৳ 0" : formatPrice(summary.totalPaid)}</strong>
          </div>
          <div className="classes-stat">
            <span>Balance due</span>
            <strong>{summary.totalBalance === 0 ? "৳ 0" : formatPrice(summary.totalBalance)}</strong>
          </div>
        </div>
      )}

      <div className="classes-toolbar">
        {batches.length > 1 && (
          <div className="classes-filter-field">
            <label htmlFor={`fees-batch-${scope}`}>Batch</label>
            <select
              id={`fees-batch-${scope}`}
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            >
              <option value="">All batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="classes-filter-field">
          <label htmlFor={`fees-month-${scope}`}>Month (YYYY-MM)</label>
          <input
            id={`fees-month-${scope}`}
            type="text"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            placeholder="e.g. 2027-01"
          />
        </div>
        {(batchFilter || monthFilter) && (
          <button
            type="button"
            className="btn btn-plain btn-sm"
            onClick={() => {
              setBatchFilter("");
              setMonthFilter("");
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {error ? (
        <div role="alert">
          <p>Could not load fee records. {error}</p>
          <button type="button" className="btn btn-sm" onClick={loadFees}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="classes-empty">
          Loading fee ledger...
        </p>
      ) : !records || records.length === 0 ? (
        <p className="classes-empty">No manual demo fee records found.</p>
      ) : (
        <div className="classes-table-wrap">
          <table className="classes-table">
            <thead>
              <tr>
                <th scope="col">Month</th>
                {isManage && <th scope="col">Student</th>}
                <th scope="col">Batch &amp; Course</th>
                <th scope="col">Amount</th>
                <th scope="col">Paid</th>
                <th scope="col">Balance</th>
                <th scope="col">Status</th>
                <th scope="col">Details</th>
                {isManage && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record._id}>
                  <th scope="row">{formatBillingMonth(record.month)}</th>
                  {isManage && (
                    <td>
                      <div>{record.student?.name}</div>
                      <div className="classes-muted">{record.student?.email}</div>
                    </td>
                  )}
                  <td>
                    <div>{record.batch?.name}</div>
                    <div className="classes-muted">{record.course?.title}</div>
                  </td>
                  <td>{record.amount === 0 ? "৳ 0" : formatPrice(record.amount)}</td>
                  <td>{record.paidAmount === 0 ? "৳ 0" : formatPrice(record.paidAmount)}</td>
                  <td>{record.balance === 0 ? "৳ 0" : formatPrice(record.balance)}</td>
                  <td>
                    <span className={`classes-badge ${FEE_BADGE_CLASS[record.status] ?? ""}`}>
                      {feeStatusLabel(record.status)}
                    </span>
                  </td>
                  <td>
                    {record.dueDate && (
                      <div className="classes-muted">Due {formatIsoDate(record.dueDate)}</div>
                    )}
                    {record.paidDate && (
                      <div className="classes-muted">Paid {formatIsoDate(record.paidDate)}</div>
                    )}
                    {record.note && <div>{record.note}</div>}
                  </td>
                  {isManage && (
                    <td>
                      <div className="classes-card-actions" style={{ paddingTop: 0 }}>
                        <button
                          type="button"
                          className="btn btn-plain btn-sm"
                          onClick={() => startEdit(record)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeletingRecord(record)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={deletingRecord !== null}
        title="Delete demo fee record?"
        confirmLabel="Delete record"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingRecord(null)}
      >
        <p>
          Remove the manual demo fee entry for {deletingRecord?.student?.name} (
          {formatBillingMonth(deletingRecord?.month)})?
        </p>
      </ConfirmDialog>
    </section>
  );
};

FeeLedgerSection.propTypes = {
  scope: PropTypes.oneOf(["manage", "student", "guardian"]).isRequired,
  batches: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      members: PropTypes.arrayOf(
        PropTypes.shape({
          _id: PropTypes.string.isRequired,
          name: PropTypes.string.isRequired,
          email: PropTypes.string.isRequired,
        })
      ),
      course: PropTypes.shape({
        _id: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
      }),
    })
  ).isRequired,
  studentId: PropTypes.string,
  defaultMonth: PropTypes.string,
};

export default FeeLedgerSection;
