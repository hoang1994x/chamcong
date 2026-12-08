export const domain =
  process.env.REACT_APP_DOMAIN ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? window.location.hostname
    : undefined);
