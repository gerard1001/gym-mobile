import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/** Which side of the app this phone uses (remembered from the welcome screen). */
export type AppMode = 'member' | 'staff';

const MEMBER_TOKEN = 'gympin.memberToken';
const STAFF_TOKEN = 'gympin.staffToken';
const MODE = 'gympin.mode';
const MEMBER_ID = 'gympin.memberId';

// Tokens live only in SecureStore (Keychain / Keystore), never AsyncStorage.
export const memberToken = {
  get: () => SecureStore.getItemAsync(MEMBER_TOKEN),
  set: (token: string) => SecureStore.setItemAsync(MEMBER_TOKEN, token),
  clear: () => SecureStore.deleteItemAsync(MEMBER_TOKEN),
};

export const staffToken = {
  get: () => SecureStore.getItemAsync(STAFF_TOKEN),
  set: (token: string) => SecureStore.setItemAsync(STAFF_TOKEN, token),
  clear: () => SecureStore.deleteItemAsync(STAFF_TOKEN),
};

export const appMode = {
  get: async () => ((await AsyncStorage.getItem(MODE)) as AppMode | null) ?? null,
  set: (mode: AppMode) => AsyncStorage.setItem(MODE, mode),
  clear: () => AsyncStorage.removeItem(MODE),
};

/** The gym (membership) last chosen, sent as X-Member-Id. Not secret. */
export const selectedMember = {
  get: () => AsyncStorage.getItem(MEMBER_ID),
  set: (id: string) => AsyncStorage.setItem(MEMBER_ID, id),
  clear: () => AsyncStorage.removeItem(MEMBER_ID),
};
