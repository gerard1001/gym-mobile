import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { PushData, PushDeviceRegistered } from '@/shared';
import { api } from './api';

/**
 * App notifications (README "Push notifications"). The backend sends through Expo with
 * channelId 'default'; when a member has the app, the gym's automatic messages come here for free
 * instead of WhatsApp / SMS.
 */

// Show notifications that arrive while the app is open, too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let channelReady: Promise<unknown> | null = null;
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync('default', {
    name: 'Gym messages',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    lightColor: '#1b6c74',
  });
  return channelReady;
}

function projectId(): string | undefined {
  return (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? Constants.easConfig?.projectId;
}

/**
 * Expo Go on Android has no remote push since SDK 53 (its push APIs throw). Notifications need the
 * GymPin build there; everything else runs in Expo Go.
 */
const pushUnavailable = Platform.OS === 'android' && isRunningInExpoGo();

type Mode = 'member' | 'staff';
const PATH: Record<Mode, string> = { member: '/member-auth/push-device', staff: '/auth/push-device' };

async function send(mode: Mode, token: string) {
  await api<PushDeviceRegistered>(PATH[mode], { body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' }, memberId: null });
}

/**
 * Ask for permission (once), get the Expo push token and give it to the backend. Quietly does
 * nothing on simulators, without permission, or without an EAS project id (run `eas init`).
 */
export async function registerForPush(mode: Mode): Promise<string | null> {
  if (!Device.isDevice || pushUnavailable) return null;
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const id = projectId();
  if (!id) {
    console.warn('[push] No EAS projectId in app config: run `npx eas-cli@latest init` to enable notifications.');
    return null;
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  await send(mode, token);
  return token;
}

/** Register after sign-in (each app start: the backend moves the token to this session) and when the token changes. */
export function usePushRegistration(mode: Mode, enabled: boolean) {
  useEffect(() => {
    if (!enabled || pushUnavailable) return;
    registerForPush(mode).catch(() => undefined); // offline: next start
    const sub = Notifications.addPushTokenListener(() => {
      // The listener gives the native token; ask for the Expo one again.
      registerForPush(mode).catch(() => undefined);
    });
    return () => sub.remove();
  }, [mode, enabled]);
}

/** Runs `onOpen` once for each notification the user taps (also the one that cold-started the app). */
export function useNotificationTaps(onOpen: (data: PushData) => void) {
  const last = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  const cb = useRef(onOpen);
  cb.current = onOpen;
  useEffect(() => {
    if (!last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = last.notification.request.content.data as Partial<PushData> | undefined;
    if (data && typeof data.kind === 'string') {
      cb.current(data as PushData);
      Notifications.clearLastNotificationResponse();
    }
  }, [last]);
}
