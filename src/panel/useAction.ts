import { useToast } from "dara-ui";
import { api } from "../lib/api";

// Runs a change, reports the result and refreshes the list
export const useAction = (reload: () => void) => {
  const toast = useToast();

  return async (path: string, method: string, data?: unknown, done = "Saved") => {
    try {
      await api(path, method, data);
      toast.success(done);
      reload();
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  };
};
