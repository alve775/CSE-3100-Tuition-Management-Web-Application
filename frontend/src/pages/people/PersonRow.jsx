import PropTypes from "prop-types";
import { roleName, roles } from "../../roles.js";

// "2026-12-30T09:15:00.000Z" -> "30 Dec 2026"
// The month is American, because the British one writes "Sept" with four letters.
function formatDate(text) {
  if (!text) return "";
  const date = new Date(text);
  const month = date.toLocaleDateString("en-US", { month: "short" });
  return `${date.getDate()} ${month} ${date.getFullYear()}`;
}

// <wbr> lets a long address continue on a new line after the @
const Email = ({ address }) => {
  const end = address.indexOf("@") + 1;
  return <>{address.slice(0, end)}<wbr />{address.slice(end)}</>;
};

Email.propTypes = {
  address: PropTypes.string.isRequired,
};

// One line of the table on the People page.
//
// isYou: this is the admin who is looking. Nobody can change their own role.
// savingRole: the new role while it is on its way to the server, otherwise undefined
// onChoose: gets the chosen role, and the select that it was chosen in
const PersonRow = ({ person, isYou, savingRole, onChoose }) => {
  const selectId = `role-${person._id}`;

  return (
    <tr>
      <th scope="row">
        {person.name}
        {isYou && <> <span className="people-you">You</span></>}
        {/* A phone has no room for the next two columns. people.css shows this instead. */}
        <span className="people-email-below"><Email address={person.email} /></span>
      </th>
      <td className="people-email"><Email address={person.email} /></td>
      <td className="people-joined">{formatDate(person.createdAt)}</td>
      <td className="people-role">
        {isYou ? (
          <span className="people-own-role">{roleName(person.role)}</span>
        ) : (
          <>
            <label htmlFor={selectId} className="visually-hidden">Role of {person.name}</label>
            <select
              id={selectId}
              value={savingRole ?? person.role}
              disabled={savingRole !== undefined}
              onChange={(event) => onChoose(event.target.value, event.target)}
            >
              {roles.map(({ value, name }) => (
                <option key={value} value={value}>{name}</option>
              ))}
            </select>
          </>
        )}
      </td>
    </tr>
  );
};

PersonRow.propTypes = {
  person: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    email: PropTypes.string.isRequired,
    role: PropTypes.string.isRequired,
    createdAt: PropTypes.string,
  }).isRequired,
  isYou: PropTypes.bool.isRequired,
  savingRole: PropTypes.string,
  onChoose: PropTypes.func.isRequired,
};

export default PersonRow;
