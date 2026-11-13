import { describe, it, expect } from "vitest";
import { FieldValues } from "react-hook-form";

import * as Api from "../../services/api";
import MKV from "../../melosyskodeverk";
import * as KV from "../../kodeverk";
import { OPPRETT_NY_SAK } from "../../felleskomponenter/fagsakVelger/utils";
import { Journalpost, lagJournalforing } from "./journalforingPayload";

const ider = { journalpostID: "jp1", oppgaveID: "opp1" };

const journalpost = {
  hoveddokument: { dokumentID: "dok1" },
  vedlegg: [{ dokumentID: "ved1", logiskeVedlegg: ["Logisk"] }],
} as unknown as Journalpost;

const lagVerdier = (verdier: FieldValues = {}): FieldValues => ({
  brukerID: "30856910039",
  virksomhetOrgnr: null,
  hoveddokument: { tittel: "Søknad", logiskeVedlegg: ["Vedlegg A", ""] },
  vedlegg: ["Tittel på vedlegg"],
  skalTilordnes: true,
  mottattDato: "11.11.2026",
  forvaltningsmeldingMottaker: "INGEN",
  avsenderID: "30856910039",
  avsenderNavn: "KARAFFEL TRIVIELL",
  avsenderType: MKV.Koder.avsendertyper.PERSON,
  ...verdier,
});

describe("lagJournalforing", () => {
  it("oppretter ny sak med fagsak, søknadsperiode og land", () => {
    const { send, data } = lagJournalforing(
      lagVerdier({
        saksnummer: OPPRETT_NY_SAK,
        sakstype: "EU_EOS",
        sakstema: "MEDLEMSKAP_LOVVALG",
        behandlingstema: "ARBEID_FLERE_LAND",
        behandlingstype: "FØRSTEGANG",
        periodeFraOgMed: "01.01.2027",
        periodeTilOgMed: "31.12.2027",
        soknadsland: ["SE", "FI"],
        soknadslandFlereLandUkjentHvilke: false,
      }),
      journalpost,
      ider,
    );

    expect(send).toBe(Api.Journalforing.opprett);
    expect(data).toEqual({
      brukerID: "30856910039",
      virksomhetOrgnr: null,
      hoveddokument: { dokumentID: "dok1", tittel: "Søknad", logiskeVedlegg: ["Vedlegg A"] },
      journalpostID: "jp1",
      oppgaveID: "opp1",
      vedlegg: [{ dokumentID: "ved1", tittel: "Tittel på vedlegg", logiskeVedlegg: ["Logisk"] }],
      skalTilordnes: true,
      mottattDato: "2026-11-11",
      forvaltningsmeldingMottaker: "INGEN",
      avsenderID: "30856910039",
      avsenderNavn: "KARAFFEL TRIVIELL",
      avsenderType: MKV.Koder.avsendertyper.PERSON,
      behandlingstemaKode: "ARBEID_FLERE_LAND",
      behandlingstypeKode: "FØRSTEGANG",
      fagsak: {
        sakstype: "EU_EOS",
        sakstema: "MEDLEMSKAP_LOVVALG",
        soknadsperiode: { fom: "2027-01-01", tom: "2027-12-31" },
        land: { landkoder: ["SE", "FI"], flereLandUkjentHvilke: false },
      },
    });
  });

  it("lager ny behandling på eksisterende sak når behandlingstype er valgt", () => {
    const { send, data } = lagJournalforing(
      lagVerdier({ saksnummer: "MEL-1", behandlingstema: "ARBEID_FLERE_LAND", behandlingstype: "NY_VURDERING" }),
      journalpost,
      ider,
    );

    expect(send).toBe(Api.Journalforing.nyVurdering);
    expect(data).toMatchObject({
      saksnummer: "MEL-1",
      behandlingstemaKode: "ARBEID_FLERE_LAND",
      behandlingstypeKode: "NY_VURDERING",
    });
    expect(data).not.toHaveProperty("ingenVurdering");
  });

  it.each([
    [true, false],
    [undefined, true],
  ])("knytter til eksisterende sak (vurderDokument=%s gir ingenVurdering=%s)", (vurderDokument, ingenVurdering) => {
    const { send, data } = lagJournalforing(lagVerdier({ saksnummer: "MEL-1", vurderDokument }), journalpost, ider);

    expect(send).toBe(Api.Journalforing.knytt);
    expect(data).toMatchObject({ saksnummer: "MEL-1", ingenVurdering });
    expect(data).not.toHaveProperty("behandlingstypeKode");
  });

  it("sender ikke avsender når journalposten kommer fra EESSI", () => {
    const { data } = lagJournalforing(
      lagVerdier({ saksnummer: "MEL-1" }),
      { ...journalpost, mottaksKanalErEessi: true },
      ider,
    );

    expect(data).not.toHaveProperty("avsenderID");
    expect(data).not.toHaveProperty("avsenderNavn");
    expect(data).not.toHaveProperty("avsenderType");
  });

  describe("avsenderType", () => {
    it.each([
      ["fritekst", KV.AvsenderTyper.FRITEKST, "Fritt navn", null],
      ["annen person med orgnr", KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET, "999999999", "ORGANISASJON"],
      ["annen person med fnr", KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET, "30856910039", "PERSON"],
      [
        "utenlandsk trygdemyndighet",
        MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET,
        "SE",
        MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET,
      ],
    ])("%s", (_, avsenderType, avsenderID, forventet) => {
      const { data } = lagJournalforing(
        lagVerdier({ saksnummer: "MEL-1", avsenderType, avsenderID }),
        journalpost,
        ider,
      );

      expect(data).toHaveProperty("avsenderType", forventet);
    });
  });
});
