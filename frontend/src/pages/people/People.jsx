import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import PeopleTable from "./PeopleTable.jsx";
import { usePeople } from "./usePeople.js";
import "./people.css";

const People = () => {
  const { people, error, saving, loadPeople, saveRole } = usePeople();
  const [newAdmin, setNewAdmin] = useState(null); // the person we are asking about
  const heading = useRef(null);
  const lastSelect = useRef(null); // the select in which a role was chosen last
  usePageTitle("People");

  // A select loses the focus while it is off. This gives it back, unless the admin has gone
  // on to something else. preventScroll, because they may have scrolled on.
  useEffect(() => {
    if (document.activeElement === document.body) {
      lastSelect.current?.focus({ preventScroll: true });
    }
  }, [saving]);

  const chooseRole = (person, role, select) => {
    lastSelect.current = select;
    if (role === "admin") setNewAdmin(person);
    else saveRole(person._id, role);
  };

  const makeAdmin = () => {
    setNewAdmin(null);
    saveRole(newAdmin._id, "admin");
  };

  const tryAgain = () => {
    // The button goes away. Without this, the focus would be lost with it.
    heading.current.focus();
    loadPeople();
  };

  let content;
  if (error) {
    content = (
      <div role="alert">
        <p>The list of people could not be loaded. {error}</p>
        <button type="button" className="btn" onClick={tryAgain}>
          Try again
        </button>
      </div>
    );
  } else if (!people) {
    content = <p role="status">Loading people...</p>;
  } else {
    content = (
      <Sheet>
        <PeopleTable people={people} saving={saving} onChooseRole={chooseRole} />
      </Sheet>
    );
  }

  return (
    <div className="container page people-page">
      <h1 ref={heading} tabIndex={-1}>People</h1>
      {content}
      {/* Always here, and only open while we ask. StrictMode closes a dialog that starts open. */}
      <ConfirmDialog
        open={newAdmin !== null}
        title={newAdmin ? `Make ${newAdmin.name} an admin?` : ""}
        confirmLabel="Make admin"
        onConfirm={makeAdmin}
        onCancel={() => setNewAdmin(null)}
      >
        <p>Admins can edit and delete every course, and change the role of everyone.</p>
      </ConfirmDialog>
    </div>
  );
};

export default People;
