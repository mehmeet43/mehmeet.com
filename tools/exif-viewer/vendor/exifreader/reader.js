/*
 * Project-authored entry point for the vendored ExifReader composable subset.
 * The imported files are the unmodified upstream ExifReader 4.58.0 sources
 * under src/ (MPL-2.0). This wrapper only selects JPEG + EXIF + GPS.
 */
import {createReader} from './src/composable/core.js';
import {jpeg} from './src/composable/formats/jpeg.js';
import {exif} from './src/composable/groups/exif.js';
import {gps} from './src/composable/groups/gps.js';

export const reader = createReader({
    formats: [jpeg],
    groups: [exif, gps]
});
