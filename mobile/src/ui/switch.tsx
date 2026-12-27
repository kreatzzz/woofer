import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { tick } from '@/lib/haptics';
import { useTone } from './tone';

export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  const tone = useTone();
  return (
    <Pressable
      onPress={() => {
        tick();
        onChange(!on);
      }}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
    >
      <Animated.View
        style={{
          width: 54,
          height: 32,
          padding: 4,
          borderRadius: 16,
          backgroundColor: on ? tone.accent : tone.pressed,
          transitionProperty: 'backgroundColor',
          transitionDuration: 160,
        }}
      >
        <Animated.View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: on ? tone.onAccent : tone.secondary,
            transform: [{ translateX: on ? 22 : 0 }],
            transitionProperty: ['transform', 'backgroundColor'],
            transitionDuration: 160,
            transitionTimingFunction: 'ease-out',
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
