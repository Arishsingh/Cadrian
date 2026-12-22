"use server";

import { getSessionUser } from "./auth";
import { isChatId, removeChat } from "./chats";

export async function deleteChat(id: string): Promise<boolean> {
  const user = await getSessionUser();
  if (!user || !isChatId(id)) return false;
  await removeChat(user.email, id);
  return true;
}
