import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';

/** Door sounds, so staff know the answer without looking: ok (rising ding), check (two beeps), stop (low buzz). */
export type DoorSound = 'ok' | 'check' | 'stop';

const SOURCES: Record<DoorSound, number> = {
  ok: require('../../assets/sounds/ok.wav'),
  check: require('../../assets/sounds/check.wav'),
  stop: require('../../assets/sounds/stop.wav'),
};

const KEY = 'gympin.doorSounds';
let enabled = true;
let players: Partial<Record<DoorSound, AudioPlayer>> = {};
let ready = false;

/** Load the sounds once (the door screen calls this when it opens). */
export async function prepareDoorSounds() {
  if (ready) return;
  ready = true;
  try {
    enabled = (await AsyncStorage.getItem(KEY)) !== 'off';
    // Respect the phone's silent switch; don't stop the receptionist's music, just duck it.
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
    players = Object.fromEntries((Object.keys(SOURCES) as DoorSound[]).map((k) => [k, createAudioPlayer(SOURCES[k])]));
  } catch {
    // No audio (e.g. tests): the door works without sound.
  }
}

export function playDoorSound(sound: DoorSound) {
  if (!enabled) return;
  const p = players[sound];
  if (!p) return;
  try {
    void p.seekTo(0);
    p.play();
  } catch {
    // ignore
  }
}

export function useDoorSoundsSetting(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(enabled);
  useEffect(() => {
    void AsyncStorage.getItem(KEY).then((v) => setOn(v !== 'off'));
  }, []);
  return [
    on,
    (next: boolean) => {
      enabled = next;
      setOn(next);
      void AsyncStorage.setItem(KEY, next ? 'on' : 'off');
      if (next) playDoorSound('ok');
    },
  ];
}
