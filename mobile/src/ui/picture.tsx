import { Image, type ImageProps } from 'expo-image';
import { useEffect, useState } from 'react';

const WAITS = [400, 1500, 5000];

/** a picture that asks again when it fails. two views that want the same one
 *  at once can trip over each other in the cache, and one would stay blank. */
export function Picture({ source, ...props }: Omit<ImageProps, 'source'> & { source: string }) {
  const [tries, setTries] = useState({ of: source, count: 0, failed: false });
  const { count, failed } = tries.of === source ? tries : { count: 0, failed: false };

  useEffect(() => {
    if (!failed || count >= WAITS.length) return;
    const wait = setTimeout(() => setTries({ of: source, count: count + 1, failed: false }), WAITS[count]);
    return () => clearTimeout(wait);
  }, [source, count, failed]);

  return (
    <Image
      key={count}
      source={source}
      recyclingKey={source}
      accessible={false}
      onError={() => setTries({ of: source, count, failed: true })}
      {...props}
    />
  );
}
