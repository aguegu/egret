// Served by our own dev or preview server: this machine, or one on our own
// network. ?fake and the timing meter's reports are for these only.
export const isOwnHost = (name) => /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\]|[\w-]+\.local)$/.test(name);
export const ownHost = typeof location !== 'undefined' && isOwnHost(location.hostname);
