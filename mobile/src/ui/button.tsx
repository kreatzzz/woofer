import { ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import { type IconName, Icon } from './icon';
import { Press } from './press';
import { Text } from './text';
import { useTone } from './tone';

/** a pill with words in it. `main` is the one filled control on a surface. */
export function Button({
  label,
  icon,
  onPress,
  main = false,
  busy = false,
  disabled = false,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  main?: boolean;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const tone = useTone();
  const color = main ? tone.onAccent : tone.text;
  return (
    <Press
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled }}
      style={[
        {
          minHeight: 48,
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 26,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: main ? tone.accent : tone.surface,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : icon ? (
        <Icon name={icon} size={19} color={color} />
      ) : null}
      <Text kind="name" style={{ color }}>
        {label}
      </Text>
    </Press>
  );
}

/** play, wide rather than round, in the page's strongest ink. */
export function PlayPill({
  playing,
  loading = false,
  onPress,
  width = 76,
  height = 50,
  icon = 24,
}: {
  playing: boolean;
  loading?: boolean;
  onPress: () => void;
  width?: number;
  height?: number;
  icon?: number;
}) {
  const tone = useTone();
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={playing ? 'Pause' : 'Play'}
      depth={0.94}
      style={{
        width,
        height,
        borderRadius: height / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tone.text,
      }}
    >
      {loading ? (
        <ActivityIndicator color={tone.onAccent} />
      ) : (
        <Icon name={playing ? 'pause-filled' : 'play-filled'} size={icon} color={tone.onAccent} />
      )}
    </Press>
  );
}
