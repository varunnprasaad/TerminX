import { ipcMain } from 'electron';
import { z } from 'zod';
import { Ch } from '@shared/ipc-channels';
import { MacroInputSchema, SnippetInputSchema } from '@shared/schemas';
import type { SnippetService } from '@main/services/snippet-service';
import type { MacroService } from '@main/services/macro-service';
import type { HistoryService } from '@main/services/history-service';

export function registerSnippetIpc(
  snippets: SnippetService,
  macros: MacroService,
  history: HistoryService
): void {
  ipcMain.handle(Ch.SnippetList, () => snippets.list());
  ipcMain.handle(Ch.SnippetUpsert, (_evt, raw) => snippets.upsert(SnippetInputSchema.parse(raw)));
  ipcMain.handle(Ch.SnippetDelete, (_evt, id: string) => snippets.delete(id));

  ipcMain.handle(Ch.MacroList, () => macros.list());
  ipcMain.handle(Ch.MacroUpsert, (_evt, raw) => macros.upsert(MacroInputSchema.parse(raw)));
  ipcMain.handle(Ch.MacroDelete, (_evt, id: string) => macros.delete(id));
  ipcMain.handle(Ch.MacroPlay, async (_evt, raw) => {
    const { macroId, sessionId } = z
      .object({ macroId: z.string().min(1), sessionId: z.string().min(1) })
      .parse(raw);
    await macros.play(macroId, sessionId);
  });

  ipcMain.handle(Ch.HistorySearch, (_evt, raw) => {
    const { query, limit } = z
      .object({ query: z.string().default(''), limit: z.number().int().min(1).max(1000).default(200) })
      .parse(raw ?? {});
    return history.search(query, limit);
  });

  ipcMain.handle(Ch.HistoryAppend, (_evt, raw) => {
    const { sessionId, profileId, command } = z
      .object({
        sessionId: z.string().min(1),
        profileId: z.string().nullable(),
        command: z.string().min(1).max(8000)
      })
      .parse(raw);
    return history.append({ sessionId, profileId, command });
  });
}
