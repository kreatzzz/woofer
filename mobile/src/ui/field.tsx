import { type ComponentRef, type RefObject, useRef } from 'react';
import { TextInput, View } from 'react-native';
import { Icon } from './icon';
import { IconButton } from './press';
import { useTone } from './tone';

/** a pill to look something up in. */
export function Field({
  value,
  onChange,
  onSubmit,
  hint,
  label,
  height = 54,
  autoFocus,
  input,
}: {
  value: string;
  onChange: (text: string) => void;
  onSubmit?: () => void;
  hint: string;
  label: string;
  height?: number;
  autoFocus?: boolean;
  input?: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const tone = useTone();
  const own = useRef<ComponentRef<typeof TextInput>>(null);
  const field = input ?? own;
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        paddingLeft: 18,
        paddingRight: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: tone.surface,
      }}
    >
      <Icon name="search" size={21} color={tone.secondary} />
      <TextInput
        ref={field}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        placeholder={hint}
        placeholderTextColor={tone.dim}
        selectionColor={tone.accent}
        cursorColor={tone.accent}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        autoFocus={autoFocus}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.3}
        style={{ flex: 1, minWidth: 0, height, fontFamily: 'Figtree-Medium', fontSize: 17, color: tone.text, outlineWidth: 0 }}
      />
      {value ? (
        <IconButton
          icon="x"
          label="Clear"
          size={18}
          color={tone.secondary}
          onPress={() => {
            onChange('');
            field.current?.focus();
          }}
        />
      ) : null}
    </View>
  );
}
