// Audio calls in a bespoke chat, shared by both apps: ringing pushes, joining Agora and the call bar.
// Mirrors gift-collective/components/BespokeCall.tsx.
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, AppState, Modal, PermissionsAndroid, Platform, StyleSheet, Text, TurboModuleRegistry, Vibration, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { IRtcEngine } from 'react-native-agora';
import type { Event } from 'react-native-notify-kit';
import { Button, colors, fonts } from './base';

export type CallAction = 'start' | 'accept' | 'decline' | 'end';
export type CallView = { id: string; status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined'; caller: 'customer' | 'maker'; createdAt: string; answeredAt: string | null };
export type AgoraJoin = { appId: string; channel: string; uid: number; token: string };
/** Sends an action to the server. Throws with a readable message when it is refused. */
export type CallPost = (action: CallAction, callId?: string) => Promise<{ call: CallView | null; agora?: AgoraJoin | null }>;
/** The data of a call push. `rid` is the request id. */
export type CallData = { type: 'call_incoming' | 'call_ended' | 'call_missed'; callId: string; rid: string; recipientId: string; from: string };

const MAX_CALL_MS = 10 * 60_000;
const RING_MS = 45_000;
const PUSH_TASK = 'tgc-call-push';
// Created natively by plugins/withCallChannel.js, with the phone's ringtone.
const CHANNEL = 'incoming_calls';
const SETUP_KEY = 'tgc_call_setup_seen';
const MIC_BLOCKED = 'Calls need your microphone. Try again to allow it, or turn on microphone access in your phone settings.';
const FAILED = 'The call could not be connected. Please try again.';

// Native modules that Expo Go does not have: loaded only when used.
// Checked by name first: Metro reports a failed module load as fatal, even inside try/catch.
function notifyKit(): typeof import('react-native-notify-kit') | null {
  if (!TurboModuleRegistry.get('NotifeeApiModule')) return null;
  try { return require('react-native-notify-kit'); } catch { return null; }
}
// Calls already ringing, so a push and a poll don't restart each other's ringtone.
const ringing = new Set<string>();
const cancelRinging = (callId: string) => {
  ringing.delete(callId);
  void notifyKit()?.default.cancelNotification(callId).catch(() => {});
};

/** True for the chat log line of a call nobody answered. The text comes from the server. */
export const isUnanswered = (line?: string | null) => /^(Missed call|Call declined)/.test(line ?? '');

/** Finds the call data in the shapes a push can arrive in. */
export function readCallData(raw: unknown, depth = 0): CallData | null {
  let v: any = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } }
  if (!v || typeof v !== 'object') return null;
  if (typeof v.type === 'string' && v.type.startsWith('call_') && typeof v.callId === 'string') return v as CallData;
  if (depth > 2) return null;
  for (const k of ['dataString', 'body', 'data', 'notification']) {
    const found = readCallData(v[k], depth + 1);
    if (found) return found;
  }
  return null;
}

async function showRinging(d: CallData) {
  const nk = notifyKit();
  if (!nk || ringing.has(d.callId)) return;
  ringing.add(d.callId);
  const { default: notifee, AndroidCategory, AndroidImportance, AndroidVisibility } = nk;
  const open = { id: 'default', launchActivity: 'default' };
  // `mainComponent` makes notify-kit put the call on the full-screen intent, which
  // plugins/withCallLockScreen.js needs before showing the app over the lock screen.
  const fullScreen = { ...open, mainComponent: 'main' };
  try {
    await notifee.displayNotification({
      id: d.callId,
      title: `${d.from} is calling`,
      body: 'Audio call on The Gift Collective',
      data: { ...d },
      android: {
        channelId: CHANNEL, category: AndroidCategory.CALL, importance: AndroidImportance.HIGH, visibility: AndroidVisibility.PUBLIC,
        loopSound: true, ongoing: true, autoCancel: false, timeoutAfter: RING_MS,
        pressAction: open, fullScreenAction: fullScreen,
        actions: [
          { title: 'Accept', pressAction: { id: 'accept', launchActivity: 'default' } },
          { title: 'Decline', pressAction: { id: 'decline' } },
        ],
      },
    });
  } catch {
    ringing.delete(d.callId);
  }
}

/** Starts or stops ringing for a call push. */
async function onCallPush(raw: unknown) {
  const d = readCallData(raw);
  if (d?.type === 'call_incoming') { if ((await canRing?.().catch(() => false)) !== false) await showRinging(d); }
  else if (d) cancelRinging(d.callId);
}

/** Asks to show notifications. Android 13+ shows nothing without this. */
export async function ensurePushPermission() {
  if (Platform.OS === 'ios') return (await Notifications.requestPermissionsAsync()).granted;
  if (Platform.OS !== 'android') return false;
  // Android asks only once a channel exists. Channel creation fails inside Expo Go.
  await Notifications.setNotificationChannelAsync('default', { name: 'General', importance: Notifications.AndroidImportance.HIGH }).catch(() => {});
  return (await Notifications.requestPermissionsAsync()).granted;
}

// A press can arrive before the app's screens exist, so it waits here for useCallLaunch.
let pending: CallData | null = null;
let onLaunch: (() => void) | null = null;
let decline: ((d: CallData) => Promise<unknown>) | null = null;
let canRing: (() => Promise<boolean>) | null = null;
const handled = new Set<string>();
// Calls accepted from the notification. Held in memory only, so a link or route can't answer a call.
const answers = new Set<string>();
// The mounted call screens, by call id. Each is told when its call is accepted.
const screens = new Map<string, () => void>();
const screenListeners = new Set<() => void>();
const onScreens = (listener: () => void) => { screenListeners.add(listener); return () => { screenListeners.delete(listener); }; };

async function onPress(data: CallData, action: string | undefined) {
  if (action === 'decline') {
    cancelRinging(data.callId);
    await decline?.(data).catch(() => {});
    return;
  }
  const answer = action === 'accept';
  const key = `${data.callId}|${answer}`;
  if (handled.has(key)) return;
  handled.add(key);
  if (answer) { answers.add(data.callId); cancelRinging(data.callId); }
  const screen = screens.get(data.callId);
  if (screen) { screen(); return; }
  pending = data;
  onLaunch?.();
}

async function onNotifyEvent({ type, detail }: Event) {
  const nk = notifyKit();
  if (!nk || (type !== nk.EventType.PRESS && type !== nk.EventType.ACTION_PRESS)) return;
  const data = readCallData(detail.notification?.data);
  if (data?.type === 'call_incoming') await onPress(data, detail.pressAction?.id);
}

async function dismissIosCall(callId: string) {
  if (pending?.callId === callId) pending = null;
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    for (const n of shown) {
      const d = readCallData(n.request.content.data);
      if (d?.type === 'call_incoming' && d.callId === callId) {
        await Notifications.dismissNotificationAsync(n.request.identifier).catch(() => {});
      }
    }
  } catch { /* ignore */ }
}

/** Call once at module scope in the root layout, so a closed app can ring. `canRing` is false when signed out. */
export function setupCallPush(options: { decline: (d: CallData) => Promise<unknown>; canRing: () => Promise<boolean> }) {
  decline = options.decline;
  canRing = options.canRing;
  if (Platform.OS === 'ios') {
    TaskManager.defineTask(PUSH_TASK, async ({ data }) => {
      const d = readCallData(data);
      if (d?.type === 'call_ended') await dismissIosCall(d.callId);
    });
    void Notifications.registerTaskAsync(PUSH_TASK).catch(() => {});
    const sub = Notifications.addNotificationReceivedListener(n => {
      void (async () => {
        const d = readCallData(n.request.content.data);
        if (d?.type === 'call_incoming') {
          if ((await canRing?.().catch(() => false)) !== false) void onPress(d, undefined);
        } else if (d?.type === 'call_ended') {
          cancelRinging(d.callId);
          await dismissIosCall(d.callId);
        }
      })();
    });
    return () => { sub.remove(); };
  }
  if (Platform.OS !== 'android') return;
  TaskManager.defineTask(PUSH_TASK, async ({ data }) => { await onCallPush(data); });
  void Notifications.registerTaskAsync(PUSH_TASK).catch(() => {});
  // A push that arrives while the app is open, on any screen.
  Notifications.addNotificationReceivedListener(n => { void onCallPush(n.request.content.data); });
  notifyKit()?.default.onBackgroundEvent(onNotifyEvent);
}

/** Opens the call screen for a ringing notification that was pressed, including one that started the app. */
export function useCallLaunch(ready: boolean, open: (data: CallData) => void) {
  const opener = useRef(open);
  opener.current = open;
  useEffect(() => {
    if (!ready) return;
    const flush = () => { const p = pending; pending = null; if (p) opener.current(p); };
    if (Platform.OS === 'ios') {
      onLaunch = flush;
      const handle = (r: Notifications.NotificationResponse | null | undefined) => {
        if (!r) return;
        const at = r.notification.date < 1e12 ? r.notification.date * 1000 : r.notification.date;
        if (Date.now() - at > RING_MS + 5000) return;
        const data = readCallData(r.notification.request.content.data);
        if (data?.type === 'call_incoming') void onPress(data, undefined);
      };
      handle(Notifications.getLastNotificationResponse());
      flush();
      const sub = Notifications.addNotificationResponseReceivedListener(handle);
      return () => { onLaunch = null; sub.remove(); };
    }
    const nk = notifyKit();
    if (!nk || Platform.OS !== 'android') return;
    // The press that launched the app, or the full-screen ring on a locked phone.
    const check = () => {
      void (async () => {
        const initial = await nk.default.getInitialNotification();
        const data = readCallData(initial?.notification.data);
        if (data?.type !== 'call_incoming') return;
        // The launch intent can be old or made up: the call must still be ringing on this phone.
        const shown = await nk.default.getDisplayedNotifications();
        if (shown.some(n => n.id === data.callId)) await onPress(data, initial?.pressAction?.id);
      })().catch(() => {}).finally(flush);
    };
    onLaunch = flush;
    check();
    const foreground = nk.default.onForegroundEvent(e => { void onNotifyEvent(e); });
    const state = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    return () => { onLaunch = null; foreground(); state.remove(); };
  }, [ready]);
}

// modules/call-lock. Missing in Expo Go and on iOS.
const callLock = requireOptionalNativeModule<{ isOverLock(): boolean; release(): Promise<void> }>('CallLock');
const isOverLock = () => callLock?.isOverLock() ?? false;
/** Hands the phone back to its lock screen if the app was shown over it. */
const releaseLock = () => callLock?.release().catch(() => {}) ?? Promise.resolve();

/** True while the app is on screen although the phone is locked. */
function useOverLock() {
  const [locked, setLocked] = useState(isOverLock);
  useEffect(() => {
    if (!callLock) return;
    const check = () => setLocked(isOverLock());
    const timer = setInterval(check, 500);
    const state = AppState.addEventListener('change', check);
    return () => { clearInterval(timer); state.remove(); };
  }, []);
  return locked;
}

/** Rendered at each app root: nothing but a call may be used while the phone is locked. */
export function LockGuard() {
  const locked = useOverLock();
  const calls = useSyncExternalStore(onScreens, () => screens.size);
  const covering = locked && !calls;
  // Time for the call screen to open (the app may still be starting). Then back to the lock screen.
  useEffect(() => {
    if (!covering) return;
    const t = setTimeout(() => { void releaseLock(); }, 15_000);
    return () => clearTimeout(t);
  }, [covering]);
  if (!covering) return null;
  return (
    <Modal visible onRequestClose={() => {}}>
      <View style={s.screen}>
        <Text style={s.name}>The Gift Collective</Text>
        <Text style={s.status}>Unlock your phone to use the app.</Text>
        <Button title="Close" kind="ghost" onPress={() => { void releaseLock(); }} testID="lock-close" />
      </View>
    </Modal>
  );
}

type Session = { callId: string; engine: IRtcEngine | null };

// Shown before Android's own prompt (Play's disclosure and consent rule). Keep it true: calls are not recorded.
function agreeToMic(side: 'customer' | 'maker') {
  const other = side === 'customer' ? 'maker' : 'customer';
  return new Promise<boolean>(resolve => Alert.alert(
    'Microphone use',
    `The Gift Collective uses your microphone for audio calls with your ${other}. During a call, your voice is sent through our calling provider, Agora. Calls are not recorded or transcribed.`,
    [{ text: 'Not now', style: 'cancel', onPress: () => resolve(false) }, { text: 'Agree', onPress: () => resolve(true) }],
    { cancelable: false },
  ));
}

async function allowMic(side: 'customer' | 'maker') {
  if (Platform.OS !== 'android') return true;
  if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) return true;
  if (!(await agreeToMic(side))) return false;
  return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) === PermissionsAndroid.RESULTS.GRANTED;
}

export function useAgoraCall({ side, post, refresh, ring }: {
  side: 'customer' | 'maker'; post: CallPost; refresh: () => void;
  /** What an incoming call found by polling rings with. Without it the phone only vibrates. */
  ring?: Pick<CallData, 'rid' | 'recipientId' | 'from'>;
}) {
  const [call, setCall] = useState<CallView | null>(null);
  const [joinedId, setJoinedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [error, setError] = useState('');
  const session = useRef<Session | null>(null);
  const connecting = useRef(false);
  // Bumped by every local action, so a poll that started earlier can't overwrite its result.
  const version = useRef(0);
  const latest = useRef({ post, refresh });
  latest.current = { post, refresh };
  const ringData = useRef(ring);
  ringData.current = ring;

  const leave = useCallback(() => {
    const s = session.current;
    session.current = null;
    setJoinedId(null);
    setMuted(false);
    setSpeaker(false);
    if (!s?.engine) return;
    s.engine.leaveChannel();
    s.engine.release();
  }, []);

  /** Called with each poll result. `startedAt` is `mark()` taken before the request was sent. */
  const sync = useCallback((next: CallView | null, startedAt: number) => {
    if (startedAt !== version.current) return;
    setCall(next);
    if (session.current && session.current.callId !== next?.id) leave();
  }, [leave]);
  const mark = useCallback(() => version.current, []);

  /** Declines, cancels or hangs up. */
  const finish = useCallback(async (action: 'decline' | 'end', callId: string) => {
    version.current++;
    leave();
    cancelRinging(callId);
    setCall(null);
    setBusy(false);
    await latest.current.post(action, callId).catch(() => {});
    version.current++;
    latest.current.refresh();
  }, [leave]);

  /** Starts a call, or answers `answering`. The microphone is allowed first so a blocked mic never rings the other side. */
  const connect = useCallback(async (answering?: CallView) => {
    if (session.current || connecting.current) return;
    connecting.current = true;
    setBusy(true);
    setError('');
    if (answering) cancelRinging(answering.id);
    try {
      if (!(await allowMic(side))) { setError(MIC_BLOCKED); return; }
      version.current++;
      let r: Awaited<ReturnType<CallPost>>;
      try {
        r = await latest.current.post(answering ? 'accept' : 'start', answering?.id);
      } catch (e) {
        version.current++;
        setError((e as Error).message || FAILED);
        latest.current.refresh();
        return;
      }
      version.current++;
      if (!r.call || !r.agora) { setCall(r.call); setError(FAILED); latest.current.refresh(); return; }
      const s: Session = { callId: r.call.id, engine: null };
      session.current = s;
      setCall(r.call);
      setJoinedId(s.callId);
      // Expo Go has no Agora module (checked by name, like notifyKit).
      if (!TurboModuleRegistry.get('AgoraRtcNg')) {
        setError("Calls need the installed app; they don't work in Expo Go.");
        await finish('end', s.callId);
        return;
      }
      try {
        const { createAgoraRtcEngine } = require('react-native-agora') as typeof import('react-native-agora');
        const engine = createAgoraRtcEngine();
        s.engine = engine;
        engine.initialize({ appId: r.agora.appId, channelProfile: 0 });
        engine.registerEventHandler({
          // The other side left: ask the server now instead of waiting for the next poll.
          onUserOffline: () => latest.current.refresh(),
          onConnectionStateChanged: (_c, state) => {
            if ((state as number) !== 5 || session.current !== s) return; // 5 = failed
            setError(FAILED);
            void finish('end', s.callId);
          },
        });
        engine.enableAudio();
        engine.setDefaultAudioRouteToSpeakerphone(false);
        const code = engine.joinChannel(r.agora.token, r.agora.channel, r.agora.uid,
          { clientRoleType: 1, publishMicrophoneTrack: true, autoSubscribeAudio: true });
        if (code < 0) throw new Error(`join ${code}`);
      } catch {
        setError(FAILED);
        await finish('end', s.callId);
      }
    } finally {
      connecting.current = false;
      setBusy(false);
    }
  }, [finish]);

  const toggleMute = useCallback(() => {
    session.current?.engine?.muteLocalAudioStream(!muted);
    setMuted(!muted);
  }, [muted]);
  const toggleSpeaker = useCallback(() => {
    session.current?.engine?.setEnableSpeakerphone(!speaker);
    setSpeaker(!speaker);
  }, [speaker]);

  // Leaving the screen hangs up the call this screen is in.
  useEffect(() => () => {
    const id = session.current?.callId;
    if (id) { leave(); void latest.current.post('end', id).catch(() => {}); }
  }, [leave]);

  const joined = Boolean(call && joinedId === call.id);
  const incoming = Boolean(call && call.status === 'ringing' && call.caller !== side && !joined);

  // Ringing stops when the call stops being incoming, not when this screen closes: it may still be ringing.
  const incomingId = incoming ? call!.id : null;
  const rang = useRef<string | null>(null);
  useEffect(() => {
    if (!incomingId) {
      if (rang.current) cancelRinging(rang.current);
      rang.current = null;
      return;
    }
    const data = ringData.current;
    if (data && Platform.OS === 'android' && notifyKit()) {
      rang.current = incomingId;
      void showRinging({ ...data, type: 'call_incoming', callId: incomingId });
      return;
    }
    Vibration.vibrate([0, 800, 800], true);
    return () => Vibration.cancel();
  }, [incomingId]);

  // The server ends a call at the limit; this hangs up even if nothing is polling.
  useEffect(() => {
    if (!joined || !call || call.status !== 'active') return;
    const left = Date.parse(call.answeredAt ?? call.createdAt) + MAX_CALL_MS - Date.now();
    const t = setTimeout(() => { void finish('end', call.id); }, Math.max(left, 0));
    return () => clearTimeout(t);
  }, [joined, call?.id, call?.status, call?.answeredAt, finish]);

  return { call, joined, incoming, busy, muted, speaker, error, sync, mark, connect, finish, toggleMute, toggleSpeaker };
}

export type CallState = ReturnType<typeof useAgoraCall>;

function Timer({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.round((now - Date.parse(since)) / 1000));
  return <Text>{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</Text>;
}

/** The bar for a ringing or running call. Renders nothing when there is none. */
export function CallBar({ state, name }: { state: CallState; name: string }) {
  const { call, joined, incoming, busy, muted, speaker, error, connect, finish, toggleMute, toggleSpeaker } = state;
  if (!call && !error) return null;
  return (
    <View style={s.bar} accessibilityLiveRegion="polite">
      {call ? (
        <>
          <Text style={s.status} testID="call-status">
            {incoming ? `${name} is calling`
              : call.status === 'ringing' ? `Calling ${name}…`
                : joined ? <>On a call with {name} · <Timer since={call.answeredAt ?? call.createdAt} /></>
                  : 'A call is in progress on another screen or device.'}
          </Text>
          <View style={s.actions}>
            {incoming ? (
              <>
                <Button title="Accept" loading={busy} onPress={() => { void connect(call); }} style={s.action} testID="call-accept" />
                <Button title="Decline" kind="danger" onPress={() => { void finish('decline', call.id); }} style={s.action} testID="call-decline" />
              </>
            ) : (
              <>
                {joined ? <Button title={muted ? 'Unmute' : 'Mute'} kind="ghost" onPress={toggleMute} style={s.action} /> : null}
                {joined ? <Button title={speaker ? 'Earpiece' : 'Speaker'} kind="ghost" onPress={toggleSpeaker} style={s.action} /> : null}
                <Button title={call.status === 'ringing' ? 'Cancel' : 'Hang up'} kind="danger" onPress={() => { void finish('end', call.id); }} style={s.action} testID="call-end" />
              </>
            )}
          </View>
        </>
      ) : null}
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

/** The screen a ringing notification opens. `poll` returns the live call of this chat. */
export function CallScreen({ side, callId, name, poll, post, onDone }: {
  side: 'customer' | 'maker'; callId: string; name: string;
  poll: () => Promise<CallView | null>; post: CallPost; onDone: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick(t => t + 1), []);
  const state = useAgoraCall({ side, post, refresh });
  const { call, connect, sync, mark, error } = state;
  const latestPoll = useRef(poll);
  latestPoll.current = poll;
  const latestDone = useRef(onDone);
  latestDone.current = onDone;
  const answered = useRef(false);
  const [answer, setAnswer] = useState(false);
  const locked = useOverLock();
  const done = useCallback(() => { void releaseLock().then(() => latestDone.current()); }, []);

  useEffect(() => {
    const take = () => { if (answers.delete(callId)) setAnswer(true); };
    screens.set(callId, take);
    screenListeners.forEach(l => l());
    take();
    return () => {
      screens.delete(callId);
      screenListeners.forEach(l => l());
      void releaseLock();
    };
  }, [callId]);

  useEffect(() => {
    let stopped = false;
    const run = async () => {
      const at = mark();
      try {
        const next = await latestPoll.current();
        if (stopped) return;
        sync(next, at);
        setLoaded(true);
      } catch { /* try again on the next tick */ }
    };
    void run();
    const t = setInterval(run, 3000);
    return () => { stopped = true; clearInterval(t); };
  }, [tick, sync, mark]);

  useEffect(() => {
    if (!answer || answered.current || call?.id !== callId || call.status !== 'ringing') return;
    answered.current = true;
    void connect(call);
  }, [answer, call, callId, connect]);

  const ended = loaded && !call;
  useEffect(() => { if (ended) cancelRinging(callId); }, [ended, callId]);
  // Over the lock screen it closes even after an error: the app must not stay open there.
  useEffect(() => {
    if (!ended || (error && !locked)) return;
    const t = setTimeout(done, 1500);
    return () => clearTimeout(t);
  }, [ended, error, locked, done]);

  const body = (
    <View style={s.screen}>
      <Text style={s.name}>{name}</Text>
      {!loaded ? <Text style={s.status}>Connecting…</Text> : ended ? <Text style={s.status}>Call ended</Text> : null}
      <CallBar state={state} name={name} />
      {ended || (locked && !loaded) ? <Button title="Close" kind="ghost" onPress={done} testID="call-close" /> : null}
    </View>
  );
  // Over the lock screen the call covers the whole app, and Back does nothing.
  return locked ? <Modal visible onRequestClose={() => {}}>{body}</Modal> : body;
}

type SetupStep = { title: string; text: string; button: string; run: () => Promise<unknown> };

async function setupSteps(): Promise<SetupStep[]> {
  const nk = notifyKit();
  if (!nk) return [];
  const notifee = nk.default;
  const steps: SetupStep[] = [];
  if (!(await Notifications.getPermissionsAsync()).granted) {
    steps.push({ title: 'Notifications', text: 'Needed to show an incoming call.', button: 'Allow notifications', run: async () => {
      if (!(await ensurePushPermission())) await notifee.openNotificationSettings();
    } });
  }
  if (await notifee.isBatteryOptimizationEnabled()) {
    steps.push({ title: 'Battery', text: 'Stop battery saving from delaying calls.', button: 'Open battery settings', run: () => notifee.openBatteryOptimizationSettings() });
  }
  if ((await notifee.getPowerManagerInfo()).activity) {
    steps.push({ title: 'Auto start', text: 'Let the app start itself when a call arrives.', button: 'Open auto start settings', run: () => notifee.openPowerManagerSettings() });
  }
  return steps;
}

/** Shown once after sign-in: the phone settings that decide whether a call can ring. */
export function CallSetupPrompt() {
  const [steps, setSteps] = useState<SetupStep[]>([]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let stopped = false;
    void (async () => {
      if (await AsyncStorage.getItem(SETUP_KEY)) return;
      const found = await setupSteps();
      if (!stopped) setSteps(found);
    })().catch(() => {});
    return () => { stopped = true; };
  }, []);
  if (!steps.length) return null;
  const close = () => { setSteps([]); void AsyncStorage.setItem(SETUP_KEY, '1').catch(() => {}); };
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <Text style={s.cardTitle}>Allow calls to ring</Text>
          {steps.map(step => (
            <View key={step.title} style={s.step}>
              <Text style={s.status}>{step.text}</Text>
              <Button title={step.button} kind="ghost" onPress={() => { void step.run().catch(() => {}); }} />
            </View>
          ))}
          <Button title="Done" onPress={close} testID="call-setup-done" />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { gap: 14, padding: 18, borderRadius: 14, backgroundColor: colors.card },
  cardTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, textAlign: 'center' },
  step: { gap: 6 },
  bar: { gap: 8, margin: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.card },
  status: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  error: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger, textAlign: 'center' },
  screen: { flex: 1, justifyContent: 'center', padding: 16, gap: 12, backgroundColor: colors.cream },
  name: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink, textAlign: 'center' },
});
