import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { deleteResume, getResumeHistory } from "../services/resumeService";

export const useHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getResumeHistory();
      const items = res.data?.data ?? res.data;
      setHistory(Array.isArray(items) ? items : []);
    } catch (err) {
      const message =
        err.response?.data?.message || "Could not load resume history.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(fetchHistory, 0);
    return () => clearTimeout(timeoutId);
  }, [fetchHistory]);

  const removeHistory = async (id) => {
    try {
      await deleteResume(id);
      setHistory((items) => items.filter((item) => item._id !== id));
      toast.success("Resume analysis deleted.");
    } catch (err) {
      const message =
        err.response?.data?.message || "Could not delete this analysis.";
      toast.error(message);
    }
  };

  return { history, loading, error, fetchHistory, removeHistory };
};
