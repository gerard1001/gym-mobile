import { defineStrings, getLang, pick } from '@/i18n';
import { API_URL, REQUEST_TIMEOUT_MS } from './config';

const S = defineStrings({
  en: {
    generic: 'Something went wrong. Please try again.',
    network: 'No connection to GymPin. Check your internet and try again.',
    server: 'GymPin is having trouble right now. Please try again in a minute.',
  },
  fr: {
    generic: "Une erreur s'est produite. Réessayez.",
    network: 'Pas de connexion à GymPin. Vérifiez votre internet et réessayez.',
    server: 'GymPin a un problème en ce moment. Réessayez dans une minute.',
  },
  rw: {
    generic: 'Habaye ikibazo. Ongera ugerageze.',
    network: 'Nta murandasi uhari. Reba interineti yawe hanyuma wongere ugerageze.',
    server: 'GymPin ifite ikibazo ubu. Ongera ugerageze mu munota umwe.',
  },
});

/**
 * An error from the API ({ code, message, fieldErrors?, ...extra }) or from the network.
 * Switch on `code`; show `message`.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string[] | string> | undefined,
    readonly extra: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** No answer from the server (offline, timeout, server down). */
  get isNetwork() {
    return this.status === 0;
  }

  /** First message for a form field, if any. */
  field(name: string): string | undefined {
    const v = this.fieldErrors?.[name];
    return Array.isArray(v) ? v[0] : v;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/**
 * API errors are English with a stable `code`. In French and Kinyarwanda, show our own text for
 * the codes the app meets; otherwise (and in English) the server's message, which is more specific.
 */
const CODES: Record<'fr' | 'rw', Record<string, string>> = {
  fr: {
    VALIDATION_FAILED: 'Corrigez les champs indiqués.',
    UNAUTHENTICATED: 'Votre session est terminée. Reconnectez-vous.',
    MEMBER_UNAUTHENTICATED: 'Votre session est terminée. Reconnectez-vous.',
    FORBIDDEN: "Vous n'avez pas le droit de faire ceci.",
    ACCOUNT_SUSPENDED: 'Votre compte est suspendu. Contactez le support.',
    NOT_FOUND: 'Introuvable.',
    INTERNAL: "Une erreur s'est produite. Réessayez.",
    NO_GYM: "Choisissez d'abord une salle.",
    INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
    CODE_RECENTLY_SENT: "Un code vient d'être envoyé. Attendez un peu avant d'en demander un autre.",
    TOO_MANY_CODES: 'Trop de codes demandés. Réessayez dans une heure.',
    CODE_EXPIRED: 'Ce code a expiré. Demandez-en un nouveau.',
    NO_MEMBERSHIP: "Ce numéro n'est membre d'aucune salle sur GymPin. Demandez à votre salle de vous ajouter.",
    NOT_YOUR_MEMBERSHIP: "Ce n'est pas une de vos salles.",
    MEMBER_ARCHIVED: 'Contactez la salle.',
    FEATURE_NOT_IN_PLAN: "Cette salle n'offre pas ce service.",
    CLAIMS_OFF: "Cette salle ne prend pas les paiements ainsi. Payez à l'accueil.",
    TOO_MANY_PENDING: 'Vous avez déjà des paiements en attente de confirmation.',
    DUPLICATE_CLAIM: 'Vous avez déjà envoyé ce paiement.',
    DUPLICATE_REFERENCE: 'Cet ID de transaction est déjà enregistré.',
    NOTHING_OWED: "Vous n'avez rien à payer pour le moment.",
    PLAN_NOT_AVAILABLE: "Cette formule n'est pas disponible en ligne. Demandez à l'accueil.",
    CLAIM_DECIDED: 'Ce paiement a déjà été traité.',
    CLAIM_BUSY: "Quelqu'un traite déjà ce paiement.",
    SIGNUP_CLOSED: 'Les inscriptions à cet événement sont fermées.',
    EVENT_CANCELLED: 'Cet événement a été annulé.',
    EVENT_STARTED: "L'événement a déjà commencé.",
    ALREADY_CANCELLED: 'Cette inscription était déjà annulée.',
    QR_EXPIRED: 'Ce code a expiré. Demandez au membre de rouvrir sa carte.',
    QR_INVALID: "Cette carte n'est pas valable. Cherchez le membre par son nom.",
    DUPLICATE_VISIT: 'Une visite est déjà enregistrée à cette heure.',
    MEMBER_MERGED: 'Ce membre a été fusionné avec un autre.',
  },
  rw: {
    VALIDATION_FAILED: 'Kosora ahagaragajwe.',
    UNAUTHENTICATED: 'Igihe cyawe cyarangiye. Ongera winjire.',
    MEMBER_UNAUTHENTICATED: 'Igihe cyawe cyarangiye. Ongera winjire.',
    FORBIDDEN: 'Nta burenganzira ufite bwo gukora ibi.',
    ACCOUNT_SUSPENDED: 'Konti yawe yarahagaritswe. Vugana n’ubufasha.',
    NOT_FOUND: 'Ntibyabonetse.',
    INTERNAL: 'Habaye ikibazo. Ongera ugerageze.',
    NO_GYM: 'Banza uhitemo gym.',
    INVALID_CREDENTIALS: 'Imeyili cyangwa ijambo ry’ibanga si byo.',
    CODE_RECENTLY_SENT: 'Kode imaze koherezwa. Tegereza gato mbere yo gusaba indi.',
    TOO_MANY_CODES: 'Wasabye kode nyinshi. Ongera ugerageze nyuma y’isaha imwe.',
    CODE_EXPIRED: 'Iyo kode yarangiye. Saba indi nshya.',
    NO_MEMBERSHIP: 'Iyi nimero si iy’umunyamuryango wa gym iyo ari yo yose kuri GymPin. Saba gym yawe ikwandike.',
    NOT_YOUR_MEMBERSHIP: 'Iyi si gym yawe.',
    MEMBER_ARCHIVED: 'Vugana na gym.',
    FEATURE_NOT_IN_PLAN: 'Iyi gym ntitanga iyi serivisi.',
    CLAIMS_OFF: 'Iyi gym ntiyakira ubwishyu muri ubu buryo. Ishyurira kuri gym.',
    TOO_MANY_PENDING: 'Usanzwe ufite ubwishyu butegereje kwemezwa.',
    DUPLICATE_CLAIM: 'Wamaze kohereza ubu bwishyu.',
    DUPLICATE_REFERENCE: 'Iyi nimero y’igikorwa isanzwe yanditswe.',
    NOTHING_OWED: 'Nta kintu ugomba kwishyura ubu.',
    PLAN_NOT_AVAILABLE: 'Iri fatabuguzi ntiriboneka kuri interineti. Baza kuri gym.',
    CLAIM_DECIDED: 'Ubu bwishyu bwamaze gukemurwa.',
    CLAIM_BUSY: 'Hari undi uri gukemura ubu bwishyu.',
    SIGNUP_CLOSED: 'Kwiyandikisha kuri iki gikorwa byafunzwe.',
    EVENT_CANCELLED: 'Iki gikorwa cyahagaritswe.',
    EVENT_STARTED: 'Igikorwa cyamaze gutangira.',
    ALREADY_CANCELLED: 'Uku kwiyandikisha kwari kwarahagaritswe.',
    QR_EXPIRED: 'Iyi kode yarangiye. Saba umunyamuryango yongere afungure ikarita ye.',
    QR_INVALID: 'Iyi karita ntiyemewe. Shakisha umunyamuryango ukoresheje izina.',
    DUPLICATE_VISIT: 'Hari uruzinduko rwanditswe muri icyo gihe.',
    MEMBER_MERGED: 'Uyu munyamuryango yahujwe n’undi.',
  },
};

/** What to show for any error, with a next step. */
export function errorMessage(e: unknown): string {
  if (isApiError(e)) {
    if (e.isNetwork) return pick(S).network;
    const lang = getLang();
    if (lang !== 'en') return CODES[lang][e.code] ?? (e.status >= 500 ? pick(S).server : e.message);
    return e.message;
  }
  return pick(S).generic;
}

interface Session {
  token: string | null;
  memberId: string | null;
}

let session: Session = { token: null, memberId: null };
let onUnauthorized: ((code: string) => void) | null = null;

/** Called by the auth provider whenever the token or chosen gym changes. */
export function setApiSession(next: Partial<Session>) {
  session = { ...session, ...next };
}

/** 401 MEMBER_UNAUTHENTICATED / UNAUTHENTICATED: the auth provider signs out. */
export function setUnauthorizedHandler(fn: ((code: string) => void) | null) {
  onUnauthorized = fn;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  /** Override the gym (X-Member-Id); null = don't send it. */
  memberId?: string | null;
  signal?: AbortSignal;
  /** Give up sooner (the door can't wait 20 s; it falls back to offline). */
  timeoutMs?: number;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client': 'mobile',
    // The CSRF guard wants this on POSTs without a Bearer token (sign-in, code requests).
    'X-Requested-With': 'GymPin',
    ...opts.headers,
  };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const memberId = opts.memberId === undefined ? session.memberId : opts.memberId;
  if (memberId) headers['X-Member-Id'] = memberId;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? REQUEST_TIMEOUT_MS);
  opts.signal?.addEventListener('abort', () => controller.abort());

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', pick(S).network, undefined, {});
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const { code, message, fieldErrors, ...extra } = (data ?? {}) as {
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string[] | string>;
    } & Record<string, unknown>;
    const err = new ApiError(
      res.status,
      code ?? `HTTP_${res.status}`,
      message ?? (res.status >= 500 ? pick(S).server : pick(S).generic),
      fieldErrors,
      extra,
    );
    if (res.status === 401 && session.token) onUnauthorized?.(err.code);
    throw err;
  }
  return data as T;
}
