import { Image } from '../Image.ts';
import { getClamp } from '../utils/clamp.ts';
import checkProcessable from '../utils/validators/checkProcessable.ts';

/**
 * One calibration patch of the white card: the color sampled from the shot
 * (the cast side) and the color read on the calibrated screen (the target
 * side). Channels are ordered red, green, blue.
 */
export interface CalmCastPatch {
  /** Measured (original) RGB values, in the order the patches were sampled. */
  measured: [number, number, number];
  /** Corrected RGB values read from the calibrated screen. */
  reference: [number, number, number];
}

/**
 * The four patches of the 2x2 white card from the tonight work order.
 * Sampling order is row-major starting at the top-left corner:
 * top-left, top-right, bottom-left, bottom-right.
 *
 * Original values (work-order left side):
 *   10,20,30  40,50,60  70,80,90  100,110,120
 * Screen-read corrected values (work-order right side):
 *   12,20,26  47,50,52  83,80,78  118,110,104
 */
export const CALM_CAST_CARD: readonly CalmCastPatch[] = [
  { measured: [10, 20, 30], reference: [12, 20, 26] },
  { measured: [40, 50, 60], reference: [47, 50, 52] },
  { measured: [70, 80, 90], reference: [83, 80, 78] },
  { measured: [100, 110, 120], reference: [118, 110, 104] },
];

export interface CalmCastOptions {
  /**
   * Calibration patches used to fit the per-channel cast correction.
   * @default {@link CALM_CAST_CARD} (the four work-order patches).
   */
  patches?: readonly CalmCastPatch[];
}

interface ChannelFit {
  /** Slope of the least-squares line `target = slope * measured + intercept`. */
  slope: number;
  /** Intercept of the least-squares line. */
  intercept: number;
}

/**
 * Fit a least-squares affine mapping from measured to reference values for
 * one channel across the calibration patches.
 * @param measured - Measured channel values.
 * @param reference - Corrected channel values.
 * @returns The fitted slope and intercept.
 */
function fitChannel(
  measured: readonly number[],
  reference: readonly number[],
): ChannelFit {
  const count = measured.length;
  const meanX = measured.reduce((sum, value) => sum + value, 0) / count;
  const meanY = reference.reduce((sum, value) => sum + value, 0) / count;

  let sumSquaredX = 0;
  let sumCross = 0;
  for (let index = 0; index < count; index++) {
    const deltaX = measured[index] - meanX;
    sumSquaredX += deltaX ** 2;
    sumCross += deltaX * (reference[index] - meanY);
  }

  if (sumSquaredX === 0) {
    // All patches share the same measured value for this channel: the only
    // sensible correction is the mean of the reference values.
    return { slope: 0, intercept: meanY };
  }

  const slope = sumCross / sumSquaredX;
  const intercept = meanY - slope * meanX;
  return { slope, intercept };
}

/**
 * Remove the color cast of the white card and apply the same per-channel
 * calibration to a whole image.
 *
 * For each of the red, green and blue channels an affine correction
 * `corrected = slope * measured + intercept` is fitted by least squares
 * through the four calibration patches (the four 2x2 card blocks sampled in
 * row-major order). Every pixel of the image is then mapped through its
 * channel line, rounded to the nearest integer and clamped to the image
 * range. The source image is not modified; a new image is returned.
 * @param image - RGB or RGBA image to correct.
 * @param options - Optional calibration patches.
 * @returns A new image with the cast corrected.
 */
export function calmCast(image: Image, options: CalmCastOptions = {}): Image {
  const patches = options.patches ?? CALM_CAST_CARD;

  checkProcessable(image, {
    colorModel: ['RGB', 'RGBA'],
  });

  if (patches.length < 2) {
    throw new RangeError('calmCast requires at least two calibration patches');
  }

  const fits: ChannelFit[] = [0, 1, 2].map((channel) =>
    fitChannel(
      patches.map((patch) => patch.measured[channel]),
      patches.map((patch) => patch.reference[channel]),
    ),
  );

  const clamp = getClamp(image);
  const result = Image.createFrom(image);

  for (let row = 0; row < image.height; row++) {
    for (let column = 0; column < image.width; column++) {
      const pixel = image.getPixel(column, row);
      const corrected: number[] = [0, 0, 0];
      for (let channel = 0; channel < 3; channel++) {
        const fit = fits[channel];
        const predicted = fit.slope * pixel[channel] + fit.intercept;
        corrected[channel] = Math.round(clamp(predicted));
      }
      if (image.alpha) {
        corrected[3] = pixel[3];
      }
      result.setPixel(column, row, corrected);
    }
  }

  return result;
}
