import { useState } from "react";
import PropTypes from "prop-types";
import Field from "../../components/form/Field.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import PersonRow from "./PersonRow.jsx";

// Thousands of rows would make typing slow, and nobody reads that far.
const maxRows = 100;

// Makes two texts equal when they look the same. Some Bangla letters can be saved in two
// ways, and which one it is depends on the keyboard. normalize() picks one of them.
const simplify = (text) => text.normalize().trim().toLowerCase();

function countPeople(found, total, isSearching) {
  if (found === 0) return "Nobody found";
  const everybody = total === 1 ? "1 person" : `${total} people`;
  return isSearching ? `${found} of ${everybody}` : everybody;
}

// The register: a field to find somebody, and the table with everybody who fits.
// "people" and "saving" come from usePeople.js.
const PeopleTable = ({ people, saving, onChooseRole }) => {
  const { user } = UserData();
  const [text, setText] = useState("");

  const wanted = simplify(text);
  const found = people.filter(
    ({ name, email }) => simplify(name).includes(wanted) || simplify(email).includes(wanted)
  );

  // One form around everything, because form.css then also styles the selects in the table.
  // It is never sent: without preventDefault, Enter in the field would load the page again.
  return (
    <form className="form" onSubmit={(event) => event.preventDefault()}>
      <div className="people-search">
        <Field label="Find a person">
          {(field) => (
            <input
              {...field}
              type="text"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </Field>
        <p role="status">{countPeople(found.length, people.length, wanted !== "")}</p>
      </div>

      {found.length > 0 && (
        <table className="people-table" aria-label="People">
          <thead>
            <tr>
              <th scope="col" className="people-name">Name</th>
              <th scope="col" className="people-email">Email</th>
              <th scope="col" className="people-joined">Joined</th>
              <th scope="col" className="people-role">Role</th>
            </tr>
          </thead>
          <tbody>
            {found.slice(0, maxRows).map((person) => (
              <PersonRow
                key={person._id}
                person={person}
                isYou={person._id === user._id}
                savingRole={saving[person._id]}
                onChoose={(role, select) => onChooseRole(person, role, select)}
              />
            ))}
          </tbody>
        </table>
      )}
      {found.length > maxRows && (
        <p className="people-more">
          The first {maxRows} are shown. Type a name to find others.
        </p>
      )}
    </form>
  );
};

PeopleTable.propTypes = {
  people: PropTypes.arrayOf(PropTypes.object).isRequired,
  saving: PropTypes.objectOf(PropTypes.string).isRequired,
  onChooseRole: PropTypes.func.isRequired,
};

export default PeopleTable;
