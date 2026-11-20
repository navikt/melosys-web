const erFnrLengde = (verdi) => {
  const regex = /^\d{11}$/;
  return regex.test(verdi);
};

const erDnrLengde = (verdi) => {
  const regex = /^\d{11}$/;
  return regex.test(verdi);
};

/** Sjekker kontrollsifrene i fødselsnummer og d-nummer med mod 11. Datoen sjekkes ikke.
 * Første kontrollsiffer kan gi rest 0, 1, 2 eller 3, etter regelen Skatteetaten bruker fra 2032
 * (før var bare 0 gyldig). Andre kontrollsiffer skal gi rest 0.
 * @link https://skatteetaten.github.io/folkeregisteret-api-dokumentasjon/nytt-fodselsnummer-fra-2032/
 * @param verdi
 * @returns {boolean}
 */
const erGyldigFnr = (verdi) => {
  if (!verdi) return false;
  const fodselsnr = verdi.toString();
  if (!/^\d{11}$/.test(fodselsnr)) return false;

  const siffer = [...fodselsnr].map(Number);
  const vekterK1 = [3, 7, 6, 1, 8, 9, 4, 5, 2, 1];
  const vekterK2 = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2, 1];
  const rest = (vekter) => vekter.reduce((sum, vekt, indeks) => sum + vekt * siffer[indeks], 0) % 11;

  return rest(vekterK1) <= 3 && rest(vekterK2) === 0;
};

/** Validering av d-nummer kjører også mod 11 med samme vekter som fnr.
 * Gjenbruk derfor erGyldigFnr.
 *
 * @param verdi Fødselsnummer
 * @returns {boolean|*}
 */
const erGyldigDnr = (verdi) => erGyldigFnr(verdi);

// Validering av fnr og dnr er lik, trenger derfor bare sjekke om gyldig fnr
const erGyldigFnrEllerDnr = (verdi) => erGyldigFnr(verdi);

const tilSammensattNavn = (fornavn, mellomnavn, etternavn) => {
  const mellomnavnEllerTomStreng = mellomnavn ? ` ${mellomnavn}` : "";
  return `${fornavn}${mellomnavnEllerTomStreng} ${etternavn}`.trim();
};

const tilSammensattNavnFraObjekt = (navn) => {
  if (!navn) return "";
  return tilSammensattNavn(navn.fornavn || "", navn.mellomnavn, navn.etternavn || "");
};

export {
  erFnrLengde,
  erDnrLengde,
  erGyldigFnr,
  erGyldigDnr,
  erGyldigFnrEllerDnr,
  tilSammensattNavn,
  tilSammensattNavnFraObjekt,
};
