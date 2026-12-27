import { setSaved, useSaved } from '@/library/saved';
import { Button } from './button';
import { IconButton } from './press';
import { useTone } from './tone';

export function SaveButton({ uri, what }: { uri: string; what: string }) {
  const tone = useTone();
  const saved = useSaved(uri);
  return (
    <IconButton
      icon={saved ? 'circle-check' : 'circle-plus'}
      label={saved ? `Remove this ${what} from your library` : `Add this ${what} to your library`}
      color={saved ? tone.accent : tone.text}
      size={25}
      onPress={() => void setSaved(uri, !saved)}
    />
  );
}

export function FollowButton({ uri }: { uri: string }) {
  const saved = useSaved(uri);
  return (
    <Button label={saved ? 'Following' : 'Follow'} onPress={() => void setSaved(uri, !saved)} />
  );
}
