import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CropRect } from '@tgc/core';
import { Body, Button, Row, Skeleton, colors } from './base';

const MIN = 0.1; // smallest crop side, as a fraction of the picture
const FULL: CropRect = { x: 0, y: 0, w: 1, h: 1 };
const PAD = 22; // room around the picture so corner handles stay touchable on Android
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;
type Grip = 'move' | (typeof CORNERS)[number];
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Width divided by height of a remote picture, once known. */
function useAspect(uri: string) {
  const [aspect, setAspect] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    Image.getSize(uri, (w, h) => { if (live && w && h) setAspect(w / h); }, () => { if (live) setAspect(1); });
    return () => { live = false; };
  }, [uri]);
  return aspect;
}

/** `r` moved or resized by (dx, dy), all in fractions of the picture. */
function drag(r: CropRect, grip: Grip, dx: number, dy: number): CropRect {
  if (grip === 'move') return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) };
  let left = r.x, top = r.y, right = r.x + r.w, bottom = r.y + r.h;
  if (grip[1] === 'l') left = clamp(left + dx, 0, right - MIN); else right = clamp(right + dx, left + MIN, 1);
  if (grip[0] === 't') top = clamp(top + dy, 0, bottom - MIN); else bottom = clamp(bottom + dy, top + MIN, 1);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** The largest square (in pixels) centred inside `r`. */
function square(r: CropRect, aspect: number): CropRect {
  const side = Math.min(r.w * aspect, r.h); // in picture heights
  const w = side / aspect;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - side) / 2, w, h: side };
}

/** Full-screen crop editor. `onDone(null)` means the whole picture. */
export function CropModal({ uri, initial, onDone, onCancel }: {
  uri: string; initial?: CropRect; onDone: (rect: CropRect | null) => void; onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  const aspect = useAspect(uri);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [rect, setRect] = useState<CropRect>(initial ?? FULL);
  const width = aspect ? Math.max(0, Math.min(area.width - 2 * PAD, (area.height - 2 * PAD) * aspect)) : 0;
  const height = aspect ? width / aspect : 0;

  // The responders are made once, so they read the latest values through a ref.
  const live = useRef({ rect, width, height });
  live.current = { rect, width, height };
  const grips = useMemo(() => {
    const make = (grip: Grip) => {
      let start = FULL;
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => { start = live.current.rect; },
        onPanResponderMove: (_, g) => {
          const { width: w, height: h } = live.current;
          if (w && h) setRect(drag(start, grip, g.dx / w, g.dy / h));
        },
      }).panHandlers;
    };
    return { move: make('move'), tl: make('tl'), tr: make('tr'), bl: make('bl'), br: make('br') };
  }, []);

  const box = { left: rect.x * width, top: rect.y * height, width: rect.w * width, height: rect.h * height };
  const isFull = rect.x < 0.001 && rect.y < 0.001 && rect.w > 0.999 && rect.h > 0.999;

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <View style={[s.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <Body style={{ color: '#fff', marginBottom: 12 }}>Drag the corners to keep just the product.</Body>
        <View style={s.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
          {!width ? <Skeleton count={1} height={120} /> : (
            <View style={{ width: width + 2 * PAD, height: height + 2 * PAD }}>
              <View style={{ position: 'absolute', left: PAD, top: PAD, width, height }}>
                <Image source={{ uri }} style={{ width, height }} />
                {/* Dim what will be cut off. */}
                <View pointerEvents="none" style={[s.dim, { left: 0, right: 0, top: 0, height: box.top }]} />
                <View pointerEvents="none" style={[s.dim, { left: 0, right: 0, top: box.top + box.height, bottom: 0 }]} />
                <View pointerEvents="none" style={[s.dim, { left: 0, width: box.left, top: box.top, height: box.height }]} />
                <View pointerEvents="none" style={[s.dim, { left: box.left + box.width, right: 0, top: box.top, height: box.height }]} />
                <View testID="crop.box" style={[s.box, box]} {...grips.move} />
              </View>
              {CORNERS.map((c) => (
                <View
                  key={c} testID={`crop.${c}`} accessibilityLabel={`Crop corner ${c}`} {...grips[c]}
                  style={[s.grip, {
                    left: box.left + (c[1] === 'r' ? box.width : 0),
                    top: box.top + (c[0] === 'b' ? box.height : 0),
                  }]}
                >
                  <View style={s.dot} />
                </View>
              ))}
            </View>
          )}
        </View>
        <Row style={{ gap: 8, marginTop: 12 }}>
          <Button testID="crop.square" title="Square" kind="ghost" disabled={!width} onPress={() => setRect(square(rect, aspect!))} style={s.light} />
          <Button testID="crop.reset" title="Reset" kind="ghost" onPress={() => setRect(FULL)} style={s.light} />
        </Row>
        <Row style={{ gap: 8, marginTop: 8 }}>
          <Button testID="crop.cancel" title="Cancel" kind="ghost" onPress={onCancel} style={s.light} />
          <Button testID="crop.done" title="Done" disabled={!width} onPress={() => onDone(isFull ? null : rect)} style={{ flex: 1 }} />
        </Row>
      </View>
    </Modal>
  );
}

/** A thumbnail showing only the cropped part, fitted inside a `size` square. */
export function CroppedThumb({ uri, rect = FULL, size = 88 }: { uri: string; rect?: CropRect; size?: number }) {
  const aspect = useAspect(uri) ?? 1;
  const ratio = (rect.w * aspect) / rect.h;
  const width = ratio >= 1 ? size : size * ratio;
  const height = ratio >= 1 ? size / ratio : size;
  return (
    <View style={[s.thumb, { width: size, height: size }]}>
      <View style={{ width, height, overflow: 'hidden' }}>
        <Image
          source={{ uri }}
          style={{ position: 'absolute', width: width / rect.w, height: height / rect.h, left: (-rect.x * width) / rect.w, top: (-rect.y * height) / rect.h }}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink, paddingHorizontal: 12 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { position: 'absolute', backgroundColor: 'rgba(0,0,0,.6)' },
  box: { position: 'absolute', borderWidth: 2, borderColor: '#fff' },
  grip: { position: 'absolute', width: 2 * PAD, height: 2 * PAD, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.ink },
  light: { flex: 1, backgroundColor: '#fff' },
  thumb: { alignItems: 'center', justifyContent: 'center', borderRadius: 6, backgroundColor: colors.sand },
});
