// Maths for placing report labels over the camera picture.

const rad = (degrees) => (degrees * Math.PI) / 180;
const deg = (radians) => (radians * 180) / Math.PI;

export function distanceMetres(lat1, lon1, lat2, lon2) {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

// Compass direction from the first point to the second, 0 = north, 90 = east.
export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// Where the back camera points, from the phone's absolute orientation.
// The standard formula in the W3C Device Orientation specification: it stays
// correct when the phone is held upright, where "alpha" alone does not.
export function cameraHeading(alpha, beta, gamma) {
  const a = rad(alpha);
  const b = rad(beta);
  const g = rad(gamma);
  const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  return (deg(Math.atan2(east, north)) + 360) % 360;
}

// Shortest signed turn from heading to bearing: negative is to the left.
export const turnTo = (bearing, heading) => ((bearing - heading + 540) % 360) - 180;

// Ease towards a new heading the short way round, to stop labels shaking.
export const smoothHeading = (previous, next, weight = 0.2) =>
  previous === null ? next : (previous + turnTo(next, previous) * weight + 360) % 360;
