import { Text as Native, type TextProps, type TextStyle } from 'react-native';
import { useTone } from './tone';

// one family, set by size: large type is drawn together, small type is left
// as it is. the names are the font files', which is what both systems match.
const KINDS = {
  display: { fontFamily: 'Figtree-Bold', fontSize: 34, lineHeight: 37, letterSpacing: -0.75 },
  title: { fontFamily: 'Figtree-Bold', fontSize: 27, lineHeight: 31, letterSpacing: -0.55 },
  section: { fontFamily: 'Figtree-Bold', fontSize: 21, lineHeight: 26, letterSpacing: -0.4 },
  name: { fontFamily: 'Figtree-SemiBold', fontSize: 16, lineHeight: 21, letterSpacing: -0.15 },
  row: { fontFamily: 'Figtree-Medium', fontSize: 16, lineHeight: 21, letterSpacing: -0.1 },
  body: { fontFamily: 'Figtree-Regular', fontSize: 15, lineHeight: 22 },
  meta: { fontFamily: 'Figtree-Regular', fontSize: 14, lineHeight: 19 },
  small: { fontFamily: 'Figtree-Medium', fontSize: 12.5, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

export type TextKind = keyof typeof KINDS;

export function Text({
  kind = 'body',
  ink = 'text',
  style,
  ...props
}: TextProps & {
  kind?: TextKind;
  ink?: 'text' | 'secondary' | 'dim' | 'accent' | 'onAccent';
}) {
  const tone = useTone();
  return <Native maxFontSizeMultiplier={1.6} {...props} style={[KINDS[kind], { color: tone[ink] }, style]} />;
}

/** one line of text that ends in an ellipsis. */
export const Line = (props: Parameters<typeof Text>[0]) => <Text numberOfLines={1} {...props} />;

/** digits that keep their width, for times that tick. */
export const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };
