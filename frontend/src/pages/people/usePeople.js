import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api, getErrorMessage, showError } from "../../api.js";

// Loads all accounts, and saves their roles.
//
// people: the newest first, or null while there is nothing to show
// error: why they could not be loaded, or ""
// saving: the roles that are on their way to the server, by the id of the person.
//         They are not in "people" yet, so when one fails, the old role is still there.
export function usePeople() {
  const [people, setPeople] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState({});

  const loadPeople = useCallback(async () => {
    setError("");
    try {
      const oldestFirst = await api.get("/api/user/all-user");
      if (!Array.isArray(oldestFirst)) throw new Error("The answer is not a list");
      setPeople([...oldestFirst].reverse());
    } catch (error) {
      setError(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  // Several people can be saved at the same time. So every change starts from the newest
  // list ("old") and touches one person only, or a slow answer would undo a later one.
  async function saveRole(id, role) {
    setSaving((old) => ({ ...old, [id]: role }));
    try {
      const { message } = await api.put(`/api/user/${id}/role`, { role });
      setPeople((old) => old.map((person) => (person._id === id ? { ...person, role } : person)));
      toast.success(message);
    } catch (error) {
      showError(error);
    } finally {
      setSaving((old) => ({ ...old, [id]: undefined }));
    }
  }

  return { people, error, saving, loadPeople, saveRole };
}
