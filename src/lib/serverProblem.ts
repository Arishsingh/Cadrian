import { unstable_isUnrecognizedActionError } from "next/navigation";

/** What to say when a request to the server fails. A page opened before an update can't use the new version until it is refreshed. */
export const serverProblem = (error: unknown) =>
  unstable_isUnrecognizedActionError(error)
    ? "The site was just updated. Refresh the page and try again."
    : "Couldn't reach the server. Check your connection and try again.";
