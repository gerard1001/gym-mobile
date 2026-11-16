import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { isAppLang, useLanguage } from '@/i18n';
import type { Language, MemberMe } from '@/shared';
import { api } from './api';
import { keys, staffKeys } from './queries';

/**
 * Keeps the app language and the server's in step (the server's decides the language of
 * reminders, receipts, pushes and staff emails):
 * - picked in the app → saved on the server (PATCH /member-auth/me or /auth/me);
 * - not picked in the app → the app takes the server's (when the app speaks it).
 * `serverLang` undefined = not loaded yet.
 */
export function useLanguageSync(mode: 'member' | 'staff', serverLang: Language | null | undefined) {
  const { lang, chosen, adoptLang } = useLanguage();
  const qc = useQueryClient();
  const sending = useRef<string | null>(null);

  useEffect(() => {
    if (serverLang === undefined || chosen === null) return;
    if (!chosen) {
      if (isAppLang(serverLang) && serverLang !== lang) adoptLang(serverLang);
      return;
    }
    if (serverLang === lang || sending.current === lang) return;
    sending.current = lang;
    (async () => {
      try {
        if (mode === 'member') {
          const me = await api<MemberMe>('/member-auth/me', { method: 'PATCH', body: { language: lang }, memberId: null });
          qc.setQueryData(keys.memberMe, me);
        } else {
          await api('/auth/me', { method: 'PATCH', body: { language: lang } });
          await qc.invalidateQueries({ queryKey: staffKeys.me });
        }
      } catch {
        // Offline: try again the next time this runs (app start, or a new pick).
      } finally {
        sending.current = null;
      }
    })();
  }, [mode, serverLang, lang, chosen, adoptLang, qc]);
}
