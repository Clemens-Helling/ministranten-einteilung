// URL-Parameter wie im Original
const params = new URLSearchParams(location.search);
/** Anmelde-Link für einen Gottesdienst (?t=) */
export const signupToken = params.get('t') || '';
/** QR-Code in der Sakristei (?k=) */
export const checkinKey = params.get('k') || '';
/** QR-Code auf dem Zettel wählt den Namen vor (?m=<id>) */
export const presetName = params.get('m');
