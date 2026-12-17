import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Dark gradient over photos so white text stays legible (the web app's .pool-cover-shade). */
export function LinearGradientShade({ horizontal = false }: { horizontal?: boolean }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>
          <Stop offset="0" stopColor="#003a5e" stopOpacity={horizontal ? 0.85 : 0} />
          <Stop offset="1" stopColor="#003a5e" stopOpacity={horizontal ? 0.15 : 0.85} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  );
}
