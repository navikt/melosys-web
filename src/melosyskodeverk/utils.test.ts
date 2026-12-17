import MKV from "./index";
import { harFlereArbeidslandEnnTillattIVedtak } from "./utils";

const { ARBEID_TJENESTEPERSON_ELLER_FLY, UTSENDT_ARBEIDSTAKER } = MKV.Koder.behandlinger.behandlingstema;
const ART11_3B = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3B;
const ART11_5 = MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5;

describe("harFlereArbeidslandEnnTillattIVedtak", () => {
  it("tillater flere arbeidsland ved art. 11.3b", () => {
    expect(harFlereArbeidslandEnnTillattIVedtak(3, ARBEID_TJENESTEPERSON_ELLER_FLY, ART11_3B)).toBe(false);
  });

  it("tillater ikke flere arbeidsland ved art. 11.5", () => {
    expect(harFlereArbeidslandEnnTillattIVedtak(2, ARBEID_TJENESTEPERSON_ELLER_FLY, ART11_5)).toBe(true);
  });

  it("tillater ett arbeidsland ved art. 11.5", () => {
    expect(harFlereArbeidslandEnnTillattIVedtak(1, ARBEID_TJENESTEPERSON_ELLER_FLY, ART11_5)).toBe(false);
  });

  it("tillater ikke flere arbeidsland på behandlingstema som bare har ett land", () => {
    expect(harFlereArbeidslandEnnTillattIVedtak(2, UTSENDT_ARBEIDSTAKER, ART11_3B)).toBe(true);
  });
});
