/* Ultima pagină deschisă înainte de Setări: intră în mesajul „Spune-ne ce nu merge”. Rămâne în memorie, nu se salvează. */
let last = '/';
export function seeScreen(path: string) { if (path && path !== '/profil' && path !== '/problema') last = path; }
export const lastScreen = () => last;
