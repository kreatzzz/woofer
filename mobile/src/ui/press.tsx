import { type ReactNode, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { type IconName, Icon } from './icon';
import { useTone } from './tone';

const Pressed = Animated.createAnimatedComponent(Pressable);

/** gives under the finger at once, whatever it wraps. */
export function Press({
  children,
  style,
  depth = 0.97,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** how far it gives; large surfaces give less. */
  depth?: number;
}) {
  const [down, setDown] = useState(false);
  const still = useReducedMotion();
  const opacity = Number(StyleSheet.flatten(style)?.opacity ?? 1);
  return (
    <Pressed
      accessibilityRole="button"
      pressRetentionOffset={16}
      {...props}
      onPressIn={(event) => {
        setDown(true);
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setDown(false);
        props.onPressOut?.(event);
      }}
      style={[
        style,
        {
          transform: [{ scale: down && !still ? depth : 1 }],
          opacity: down && still ? opacity * 0.7 : opacity,
          transitionProperty: ['transform', 'opacity'],
          transitionDuration: 130,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    >
      {children}
    </Pressed>
  );
}

/** an icon with room around it for a thumb. */
export function IconButton({
  icon,
  label,
  onPress,
  size = 22,
  box = 44,
  on = false,
  filled = false,
  color,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  box?: number;
  /** a switch that is on stands on a tonal ground. */
  on?: boolean;
  filled?: boolean;
  color?: string;
  disabled?: boolean;
}) {
  const tone = useTone();
  return (
    <Press
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: on }}
      disabled={disabled}
      onPress={onPress}
      depth={0.9}
      hitSlop={box < 44 ? (44 - box) / 2 : 0}
      style={{
        width: box,
        height: box,
        borderRadius: box / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? tone.pressed : filled ? tone.surface : undefined,
      }}
    >
      <Icon name={icon} size={size} color={color ?? (disabled ? tone.dim : tone.text)} />
    </Press>
  );
}
