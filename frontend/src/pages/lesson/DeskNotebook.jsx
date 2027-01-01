import { useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { formatTimestamp, normalizeSeconds } from "./studyState.js";

// Original SVG cedar wood pencil resting on the desk notebook ledge.
const CedarPencil = ({ onPickUp }) => {
  const uid = useId().replace(/:/g, "");
  const woodId = `pencil-wood-${uid}`;
  const ferruleId = `pencil-brass-${uid}`;

  return (
    <button
      type="button"
      className="desk-pencil"
      onClick={onPickUp}
      aria-label="Pick up pencil to write a note"
      title="Write a note at the current timestamp"
    >
      <svg
        viewBox="0 0 240 24"
        width="210"
        height="21"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={woodId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d49e58" />
            <stop offset="48%" stopColor="#b57a36" />
            <stop offset="100%" stopColor="#845420" />
          </linearGradient>
          <linearGradient id={ferruleId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f0dc9e" />
            <stop offset="50%" stopColor="#bc9344" />
            <stop offset="100%" stopColor="#77571e" />
          </linearGradient>
        </defs>

        {/* Soft shadow beneath the pencil */}
        <ellipse cx="120" cy="20.5" rx="108" ry="2.4" fill="#180d07" opacity="0.22" />

        {/* Sharpened wood tip and graphite point */}
        <polygon points="4,12 28,5.5 28,18.5" fill="#e6cca3" />
        <polygon points="4,12 13,9.5 13,14.5" fill="#2b2d34" />

        {/* Hexagonal cedar body with faceted highlight */}
        <rect x="28" y="5.5" width="174" height="13" fill={`url(#${woodId})`} />
        <line x1="28" y1="9.4" x2="202" y2="9.4" stroke="#ecc58a" strokeWidth="1" opacity="0.55" />
        <line x1="28" y1="14.6" x2="202" y2="14.6" stroke="#6d4316" strokeWidth="1" opacity="0.5" />

        {/* Gold foil stamp on cedar shaft */}
        <line x1="92" y1="12" x2="146" y2="12" stroke="#f0d99a" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.7" />

        {/* Brass ferrule with crimps */}
        <rect x="202" y="5.2" width="18" height="13.6" fill={`url(#${ferruleId})`} />
        <line x1="206" y1="5.2" x2="206" y2="18.8" stroke="#6c4d18" strokeWidth="0.9" />
        <line x1="211" y1="5.2" x2="211" y2="18.8" stroke="#6c4d18" strokeWidth="0.9" />
        <line x1="216" y1="5.2" x2="216" y2="18.8" stroke="#6c4d18" strokeWidth="0.9" />

        {/* Rounded eraser */}
        <path d="M220 5.5 L231 5.5 C234.5 5.5 236.5 8 236.5 12 C236.5 16 234.5 18.5 231 18.5 L220 18.5 Z" fill="#c77e78" />
      </svg>
    </button>
  );
};

CedarPencil.propTypes = {
  onPickUp: PropTypes.func.isRequired,
};

// The ruled study notebook on the reading desk: manual bookmarks and timestamped private notes.
const DeskNotebook = ({
  currentTime,
  getCurrentTime,
  notes,
  bookmarks,
  storageAvailable,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAddBookmark,
  onDeleteBookmark,
  onSeek,
  onAnnounce,
}) => {
  const [noteDraft, setNoteDraft] = useState("");
  const [pinnedTime, setPinnedTime] = useState(null);
  const [bookmarkLabel, setBookmarkLabel] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState("");

  const noteInputRef = useRef(null);
  const noteFieldId = useId();
  const bookmarkFieldId = useId();
  const notesHeadingId = useId();
  const bookmarksHeadingId = useId();

  const liveSeconds = normalizeSeconds(currentTime);
  const composerTime = pinnedTime !== null ? pinnedTime : liveSeconds;

  const focusComposerWithCurrentTime = () => {
    const now = normalizeSeconds(getCurrentTime());
    setPinnedTime(now);
    noteInputRef.current?.focus();
  };

  const handleNoteSubmit = (event) => {
    event.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    const stamp = pinnedTime !== null ? pinnedTime : normalizeSeconds(getCurrentTime());
    const created = onAddNote(stamp, trimmed);
    if (created) {
      setNoteDraft("");
      setPinnedTime(null);
      onAnnounce(`Saved note at ${formatTimestamp(created.time)}`);
    }
  };

  const handleNoteKeyDown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      handleNoteSubmit(event);
    }
  };

  const handleStartEdit = (note) => {
    setEditingId(note.id);
    setEditDraft(note.text);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const handleSaveEdit = (event, note) => {
    event.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    if (onUpdateNote(note.id, trimmed)) {
      setEditingId(null);
      setEditDraft("");
      onAnnounce(`Updated note at ${formatTimestamp(note.time)}`);
    }
  };

  const handleDeleteNote = (note) => {
    onDeleteNote(note.id);
    if (editingId === note.id) handleCancelEdit();
    onAnnounce(`Deleted note at ${formatTimestamp(note.time)}`);
  };

  const handleBookmarkSubmit = (event) => {
    event.preventDefault();
    const stamp = normalizeSeconds(getCurrentTime());
    const created = onAddBookmark(stamp, bookmarkLabel);
    if (created) {
      setBookmarkLabel("");
      onAnnounce(`Added bookmark at ${formatTimestamp(created.time)}`);
    }
  };

  const handleDeleteBookmark = (bookmark) => {
    onDeleteBookmark(bookmark.id);
    onAnnounce(`Removed bookmark at ${formatTimestamp(bookmark.time)}`);
  };

  return (
    <section className="desk-notebook" aria-label="Study notebook">
      <div className="desk-notebook-ledge">
        <div className="desk-notebook-title">
          <h2>Study notebook</h2>
          <p className="desk-notebook-meta">
            {storageAvailable
              ? "Private to you on this browser."
              : "Browser storage is unavailable. Kept for this session only."}
          </p>
        </div>
        <CedarPencil onPickUp={focusComposerWithCurrentTime} />
      </div>

      <div className="desk-notebook-spread">
        {/* Left ruled sheet: Timestamped private notes */}
        <section className="desk-notebook-sheet" aria-labelledby={notesHeadingId}>
          <div className="desk-sheet-head">
            <h3 id={notesHeadingId}>Private notes</h3>
            <span className="desk-count">{notes.length}</span>
          </div>

          <form className="desk-note-form" onSubmit={handleNoteSubmit}>
            <div className="desk-note-stamp-row">
              <label htmlFor={noteFieldId}>Write a private note</label>
              <div className="desk-stamp-controls">
                <span className="desk-time-badge">At {formatTimestamp(composerTime)}</span>
                {pinnedTime !== null ? (
                  <button
                    type="button"
                    className="desk-link-btn"
                    onClick={() => setPinnedTime(null)}
                  >
                    Follow video
                  </button>
                ) : (
                  <button
                    type="button"
                    className="desk-link-btn"
                    onClick={() => setPinnedTime(normalizeSeconds(getCurrentTime()))}
                  >
                    Hold time
                  </button>
                )}
              </div>
            </div>

            <textarea
              ref={noteInputRef}
              id={noteFieldId}
              className="desk-ruled-textarea"
              rows={3}
              value={noteDraft}
              onChange={(event) => {
                const nextValue = event.target.value;
                if (nextValue === "") {
                  setPinnedTime(null);
                } else if (noteDraft === "" && pinnedTime === null) {
                  setPinnedTime(normalizeSeconds(getCurrentTime()));
                }
                setNoteDraft(nextValue);
              }}
              onKeyDown={handleNoteKeyDown}
              placeholder="Write a summary, formula, or question for this moment..."
            />

            <div className="desk-note-form-actions">
              <button type="submit" className="btn desk-btn-sm" disabled={!noteDraft.trim()}>
                Save note
              </button>
            </div>
          </form>

          {notes.length === 0 ? (
            <p className="desk-empty">
              No notes for this lesson yet. Pick up the pencil or write above to tie a note to the video.
            </p>
          ) : (
            <div className="desk-entries" role="region" aria-label="Saved private notes">
              {notes.map((note) => {
                const stamp = formatTimestamp(note.time);
                const isEditing = editingId === note.id;

                return (
                  <article key={note.id} className="desk-note">
                    <div className="desk-note-head">
                      <button
                        type="button"
                        className="desk-seek-btn"
                        onClick={() => onSeek(note.time)}
                        aria-label={`Seek to ${stamp}`}
                      >
                        {stamp}
                      </button>

                      {!isEditing && (
                        <div className="desk-entry-actions">
                          <button
                            type="button"
                            className="desk-link-btn"
                            onClick={() => handleStartEdit(note)}
                            aria-label={`Edit note at ${stamp}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="desk-link-btn desk-link-danger"
                            onClick={() => handleDeleteNote(note)}
                            aria-label={`Delete note at ${stamp}`}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <form className="desk-edit-form" onSubmit={(event) => handleSaveEdit(event, note)}>
                        <textarea
                          className="desk-ruled-textarea"
                          aria-label={`Edit note at ${stamp}`}
                          rows={3}
                          value={editDraft}
                          onChange={(event) => setEditDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              event.preventDefault();
                              handleCancelEdit();
                            }
                          }}
                        />
                        <div className="desk-entry-actions">
                          <button type="submit" className="btn desk-btn-sm" disabled={!editDraft.trim()}>
                            Save changes
                          </button>
                          <button type="button" className="btn btn-plain desk-btn-sm" onClick={handleCancelEdit}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className="desk-note-body">{note.text}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right ruled sheet: Manual bookmarks */}
        <section className="desk-notebook-sheet desk-bookmarks-sheet" aria-labelledby={bookmarksHeadingId}>
          <div className="desk-sheet-head">
            <h3 id={bookmarksHeadingId}>Manual bookmarks</h3>
            <span className="desk-count">{bookmarks.length}</span>
          </div>

          <form className="desk-bookmark-form" onSubmit={handleBookmarkSubmit}>
            <label htmlFor={bookmarkFieldId}>Bookmark label (optional)</label>
            <div className="desk-bookmark-inputs">
              <input
                id={bookmarkFieldId}
                type="text"
                value={bookmarkLabel}
                onChange={(event) => setBookmarkLabel(event.target.value)}
                placeholder={`Bookmark at ${formatTimestamp(liveSeconds)}`}
                maxLength={140}
              />
              <button type="submit" className="btn btn-plain desk-btn-sm">
                Add bookmark
              </button>
            </div>
          </form>

          {bookmarks.length === 0 ? (
            <p className="desk-empty">
              No bookmarks yet. Pull the silk bookmark on the open book or add a labelled moment above.
            </p>
          ) : (
            <div className="desk-entries" role="region" aria-label="Saved bookmarks">
              {bookmarks.map((bookmark) => {
                const stamp = formatTimestamp(bookmark.time);
                return (
                  <article key={bookmark.id} className="desk-bookmark-item">
                    <button
                      type="button"
                      className="desk-seek-btn"
                      onClick={() => onSeek(bookmark.time)}
                      aria-label={`Seek to bookmark ${bookmark.label} at ${stamp}`}
                    >
                      {stamp}
                    </button>
                    <span className="desk-bookmark-label">{bookmark.label}</span>
                    <button
                      type="button"
                      className="desk-link-btn desk-link-danger"
                      onClick={() => handleDeleteBookmark(bookmark)}
                      aria-label={`Remove bookmark ${bookmark.label}`}
                    >
                      Remove
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </section>
  );
};

DeskNotebook.propTypes = {
  currentTime: PropTypes.number.isRequired,
  getCurrentTime: PropTypes.func.isRequired,
  notes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      time: PropTypes.number.isRequired,
      text: PropTypes.string.isRequired,
    })
  ).isRequired,
  bookmarks: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      time: PropTypes.number.isRequired,
      label: PropTypes.string.isRequired,
    })
  ).isRequired,
  storageAvailable: PropTypes.bool.isRequired,
  onAddNote: PropTypes.func.isRequired,
  onUpdateNote: PropTypes.func.isRequired,
  onDeleteNote: PropTypes.func.isRequired,
  onAddBookmark: PropTypes.func.isRequired,
  onDeleteBookmark: PropTypes.func.isRequired,
  onSeek: PropTypes.func.isRequired,
  onAnnounce: PropTypes.func.isRequired,
};

export default DeskNotebook;
