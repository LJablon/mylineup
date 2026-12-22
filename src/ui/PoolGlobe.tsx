import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop, Text as Label } from 'react-native-svg';
import { globeScene, home, moveCamera, nearestPin, type Camera } from '../lib/globe';
import type { WorldPool } from '../lib/directory';
import { colors, fonts } from './theme';

interface Props {
  pools: WorldPool[];
  region: string;
  selected: WorldPool[];
  onPick: (pools: WorldPool[]) => void;
  onGesture: (active: boolean) => void;
}

const points = (e: GestureResponderEvent) =>
  e.nativeEvent.touches.map(({ pageX, pageY }) => ({ pageX, pageY }));

export function PoolGlobe({ pools, region, selected, onPick, onGesture }: Props) {
  const [width, setWidth] = useState(340);
  const [camera, setCamera] = useState(() => home(region));
  const live = useRef(camera);
  const gesture = useRef<{ start: Camera; touches: ReturnType<typeof points>; moved: boolean } | null>(null);
  const { height, radius, pins, land, grid } = useMemo(() => globeScene(camera, pools, width), [camera, pools, width]);

  function update(next: Camera) {
    live.current = next;
    setCamera(next);
  }
  // Rebase after a finger is added or lifted so the remaining finger can
  // continue rotating without jumping or accidentally opening a pin.
  function begin(e: GestureResponderEvent) {
    const touches = points(e);
    gesture.current = { start: live.current, touches, moved: !!gesture.current?.moved || touches.length > 1 };
    onGesture(true);
  }
  function move(e: GestureResponderEvent) {
    const g = gesture.current;
    const next = points(e);
    if (!g || !next.length) return;
    if (g.touches.length !== next.length) return begin(e);
    if (!g.moved && Math.hypot(next[0].pageX - g.touches[0].pageX, next[0].pageY - g.touches[0].pageY) < 5) return;
    g.moved = true;
    update(moveCamera(g.start, g.touches, next, height * 0.92));
  }
  function finish() {
    gesture.current = null;
    onGesture(false);
  }

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.hint}>Drag to rotate · Pinch to zoom · Tap a pin</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Reset globe" hitSlop={8}
          onPress={() => { update(home(region)); onPick([]); }}>
          <Text style={styles.reset}>Reset</Text>
        </Pressable>
      </View>
      <View testID="pool-globe" style={{ height, touchAction: 'none' }}
        onLayout={e => { if (e.nativeEvent.layout.width) setWidth(e.nativeEvent.layout.width); }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={begin}
        onResponderStart={begin}
        onResponderMove={move}
        onResponderEnd={e => { if (e.nativeEvent.touches.length) begin(e); }}
        onResponderTerminationRequest={() => false}
        onResponderTerminate={finish}
        onResponderRelease={e => {
          const tap = gesture.current && !gesture.current.moved;
          finish();
          if (tap) onPick(nearestPin(pins, e.nativeEvent.locationX, e.nativeEvent.locationY)?.pools ?? []);
        }}>
        <View pointerEvents="none">
          <Svg width={width} height={height}>
            <Defs>
              <RadialGradient id="sea" cx="32%" cy="25%" r="80%">
                <Stop offset="0" stopColor="#135b79" />
                <Stop offset="1" stopColor="#032536" />
              </RadialGradient>
            </Defs>
            <Circle cx={width/2} cy={height/2} r={radius} fill="url(#sea)" stroke="#418da5" />
            <Path d={grid ?? ''} fill="none" stroke="#49859a" strokeOpacity={0.4} strokeWidth={0.6} />
            <Path d={land ?? ''} fill="#27869b" stroke="#55a6b4" strokeWidth={0.6} />
            {pins.map(pin => {
              const active = pin.pools.some(p => selected.includes(p));
              const pilot = pin.pools.some(p => p.pilot);
              const count = pin.pools.length;
              return (
                <G key={pin.pools[0].id} x={pin.x} y={pin.y}>
                  <Circle r={count > 1 ? 15 : 11} fill="#fff" opacity={active ? 0.7 : 0.18} />
                  <Circle r={count > 1 ? 11 : 6} fill={pilot ? '#ffad62' : '#f4fcff'} stroke={active ? '#fff' : colors.deep} strokeWidth={active ? 3 : 1} />
                  {count > 1 && <Label y={4} fontSize={11} fontWeight="bold" fill={colors.deep} textAnchor="middle">{count}</Label>}
                </G>
              );
            })}
          </Svg>
        </View>
      </View>
      <Text style={styles.legend}><Text style={{ color: '#ffad62' }}>● Pilot</Text>    ● Pool    ·    Numbers group nearby pools</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: '#062a40', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, gap: 6 },
  hint: { flex: 1, fontFamily: fonts.medium, fontSize: 11, color: '#cbe7f5' },
  reset: { fontFamily: fonts.bold, fontSize: 12, paddingVertical: 6, color: colors.white },
  legend: { color: colors.white, fontFamily: fonts.medium, fontSize: 11, textAlign: 'center', padding: 12 },
});
