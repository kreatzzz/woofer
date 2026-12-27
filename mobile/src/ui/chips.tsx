import { ScrollView } from 'react-native';
import { tick } from '@/lib/haptics';
import { Press } from './press';
import { GUTTER } from './row';
import { Text } from './text';
import { useTone } from './tone';

/** one of a few. the chosen one keeps a filled ground. */
export function Chips<T extends string>({
  options,
  chosen,
  onChoose,
  inset = GUTTER,
}: {
  options: readonly { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
  inset?: number;
}) {
  const tone = useTone();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: inset, gap: 8 }}
    >
      {options.map(({ value, label }) => {
        const on = value === chosen;
        return (
          <Press
            key={value}
            onPress={() => {
              if (!on) tick();
              onChoose(value);
            }}
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={{
              minHeight: 38,
              paddingHorizontal: 16,
              borderRadius: 19,
              justifyContent: 'center',
              backgroundColor: on ? tone.accent : tone.surface,
            }}
          >
            <Text kind="row" style={{ fontSize: 15, color: on ? tone.onAccent : tone.secondary }}>
              {label}
            </Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}
