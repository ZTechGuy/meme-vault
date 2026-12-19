import sharp from 'sharp';

/**
 * Compute a perceptual hash (average hash) for an image.
 * Returns a 16-character hex string (64-bit hash).
 */
export const computePerceptualHash = async (input: Buffer | string): Promise<string> => {
  const { data } = await sharp(input)
    .resize(8, 8, { fit: 'fill' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = Array.from(data);
  const avg = pixels.reduce((sum, p) => sum + p, 0) / pixels.length;

  let hash = 0n;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] > avg) {
      hash |= 1n << BigInt(i);
    }
  }

  return hash.toString(16).padStart(16, '0');
};

/**
 * Compute hamming distance between two perceptual hashes.
 * Lower distance = more similar.
 */
export const hammingDistance = (hash1: string, hash2: string): number => {
  const n1 = BigInt('0x' + hash1);
  const n2 = BigInt('0x' + hash2);
  let xor = n1 ^ n2;
  let count = 0;
  while (xor > 0n) {
    count += Number(xor & 1n);
    xor >>= 1n;
  }
  return count;
};
