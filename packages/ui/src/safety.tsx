import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Input, colors, fonts } from './base';
import { Sheet } from './kit';

export type ReportReason = 'abusive' | 'sexual' | 'spam_or_scam' | 'contact_sharing' | 'inaccurate' | 'other';
const CHAT_REASONS: [ReportReason, string][] = [
  ['abusive', 'Abusive or harassing'], ['sexual', 'Sexual content'], ['spam_or_scam', 'Spam or a scam'],
  ['contact_sharing', 'Asking to deal outside the app'], ['other', 'Something else'],
];
const AI_REASONS: [ReportReason, string][] = [
  ['abusive', 'Offensive'], ['sexual', 'Sexual content'], ['inaccurate', 'Wrong or misleading'], ['other', 'Something else'],
];

export type BlockControl = { blockedBy: string | null; me: 'customer' | 'maker'; name: string; set: (blocked: boolean) => Promise<unknown> };

/** Report (and, in a chat, block) in one bottom sheet. */
export function SafetySheet({ visible, onClose, onReport, block, ai, title = block ? 'Report or block' : 'Report' }: {
  visible: boolean; onClose: () => void; onReport: (reason: ReportReason, note: string) => Promise<unknown>;
  block?: BlockControl; ai?: boolean; title?: string;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'report' | 'block' | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const close = () => { setReason(null); setNote(''); setDone(false); setError(''); onClose(); };
  const run = async (kind: 'report' | 'block', fn: () => Promise<unknown>, after: () => void) => {
    setBusy(kind); setError('');
    try { await fn(); after(); } catch (e) { setError((e as Error).message || 'Something went wrong. Please try again.'); } finally { setBusy(null); }
  };
  const mine = block?.blockedBy === block?.me;
  return (
    <Sheet visible={visible} onClose={close} title={title}>
      {done ? <Body testID="report-done">Thank you. Our team will review this.</Body> : (
        <View accessibilityRole="radiogroup">
          <Body muted>What is wrong?</Body>
          {(ai ? AI_REASONS : CHAT_REASONS).map(([value, label]) => (
            <Pressable key={value} onPress={() => setReason(value)} style={s.option} testID={`report-${value}`}
              accessibilityRole="radio" accessibilityState={{ selected: reason === value }}>
              <View style={[s.dot, reason === value && s.dotOn]} />
              <Body>{label}</Body>
            </Pressable>
          ))}
          <Input placeholder="Add details (optional)" value={note} onChangeText={setNote} multiline maxLength={400} />
          <Button title="Send report" disabled={!reason} loading={busy === 'report'} testID="report-send"
            onPress={() => run('report', () => onReport(reason!, note.trim()), () => setDone(true))} />
        </View>
      )}
      {block ? (
        <View style={s.block}>
          {block.blockedBy && !mine ? <Body muted>This conversation is already blocked.</Body> : (
            <>
              <Body muted>{mine ? `You blocked ${block.name}.` : `Blocking stops messages and calls between you and ${block.name}.`}</Body>
              <Button title={mine ? 'Unblock' : 'Block'} kind={mine ? 'ghost' : 'danger'} loading={busy === 'block'} testID="chat-block"
                onPress={() => run('block', () => block.set(!mine), close)} />
            </>
          )}
        </View>
      ) : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </Sheet>
  );
}

/** A quiet "Report" link with its sheet, for AI results. */
export function ReportLink({ onReport, label = 'Report this result', testID = 'report-ai' }: {
  onReport: (reason: ReportReason, note: string) => Promise<unknown>; label?: string; testID?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={s.link} hitSlop={8} accessibilityRole="button" testID={testID}>
        <Text style={s.linkText}>{label}</Text>
      </Pressable>
      <SafetySheet ai visible={open} onClose={() => setOpen(false)} onReport={onReport} />
    </>
  );
}

const SITE = 'https://thegiftcollective.shop';

/** Terms and Privacy links; `agree` adds the acceptance line shown on sign-in and registration. */
export function LegalLinks({ agree }: { agree?: boolean }) {
  const link = (path: string, label: string) => (
    <Text style={s.legalLink} accessibilityRole="link" onPress={() => { void Linking.openURL(SITE + path); }} testID={`legal${path.replace('/', '-')}`}>{label}</Text>
  );
  return (
    <Text style={s.legal}>
      {agree ? 'By continuing you agree to our ' : ''}{link('/terms', 'Terms of Service')}{agree ? ' and ' : '  ·  '}{link('/privacy', 'Privacy Policy')}
    </Text>
  );
}

const s = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.muted },
  dotOn: { borderWidth: 6, borderColor: colors.ink },
  block: { marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.sand, gap: 8 },
  error: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger, marginTop: 8 },
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textDecorationLine: 'underline' },
  legal: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: 'center', marginTop: 16 },
  legalLink: { color: colors.ink, textDecorationLine: 'underline' },
});
