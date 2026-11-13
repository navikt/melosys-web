import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { KTObject } from "@navikt/melosys-kodeverk";

import MKV from "../../melosyskodeverk";
import * as Forms from "../forms";
import * as Nav from "../../navFrontend";
import * as Api from "../../services/api";
import * as Utils from "../../utils";
import * as KV from "../../kodeverk";

import LabelMedHjelpetekst from "../labelMedHjelpetekst";
import { skalViseSoknadsperiodeOgLand } from "./utils";
import { useFeatureToggle } from "../../featuretoggle";
import { MELOSYS_PENSJONIST, MELOSYS_PENSJONIST_EØS } from "../../featuretoggle/toggleNavn";

import "./opprettSak.less";

const { FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;

/** Feltene som avhenger av hverandre, i rekkefølge. Endres ett, nullstilles de etter. */
const KASKADE = ["sakstype", "sakstema", "behandlingstema", "behandlingstype"] as const;

/** Må brukes inne i en FormProvider. */
function OpprettSak() {
  const { setValue } = useFormContext();
  const [sakstype, sakstema, behandlingstema, behandlingstype, soknadsland, flereLandUkjentHvilke, hovedpart, fom] =
    useWatch({
      name: [
        "sakstype",
        "sakstema",
        "behandlingstema",
        "behandlingstype",
        "soknadsland",
        "soknadslandFlereLandUkjentHvilke",
        "hovedpart",
        "periodeFraOgMed",
      ],
    });
  // Settes bare i journalføring, når avsender er en utenlandsk trygdemyndighet
  const utenlandskTrygdemyndighetLandkode = useWatch({ name: "utenlandskTrygdemyndighetLandkode" });
  const låsSakstype =
    !!utenlandskTrygdemyndighetLandkode &&
    !KV.erKodeIListe(
      utenlandskTrygdemyndighetLandkode,
      MKV.Kodekombinasjoner.landSomErTrygdeavtaleMyndighetslandOgEuEøsLand,
    );

  const [sakstyper, setSakstyper] = useState<KTObject[]>([]);
  const [sakstemaer, setSakstemaer] = useState<KTObject[]>([]);
  const [behandlingstemaer, setBehandlingstemaer] = useState<KTObject[]>([]);
  const [behandlingstyper, setBehandlingstyper] = useState<KTObject[]>([]);
  const erPensjonistToggleEnabled = useFeatureToggle(MELOSYS_PENSJONIST);
  const erPensjonistToggleEnabled_EØS = useFeatureToggle(MELOSYS_PENSJONIST_EØS);

  const nullstillEtter = (felt: (typeof KASKADE)[number]) =>
    KASKADE.slice(KASKADE.indexOf(felt) + 1).forEach((etterfølgende) => setValue(etterfølgende, null));

  useEffect(() => {
    Api.LovligeKombinasjoner.hentSakstyper().then(setSakstyper);
  }, []);

  useEffect(() => {
    if (sakstype) {
      Api.LovligeKombinasjoner.hentSakstemaer(hovedpart, sakstype).then(setSakstemaer);
      setBehandlingstemaer([]);
      setBehandlingstyper([]);
    }
  }, [hovedpart, sakstype]);

  useEffect(() => {
    if (sakstype && sakstema) {
      Api.LovligeKombinasjoner.hentBehandlingstemaer(hovedpart, sakstype, sakstema).then(setBehandlingstemaer);
      setBehandlingstyper([]);
    }
  }, [hovedpart, sakstype, sakstema]);

  useEffect(() => {
    if (sakstype && sakstema && behandlingstema) {
      Api.LovligeKombinasjoner.hentBehandlingstyperForNySak(hovedpart, sakstype, sakstema, behandlingstema).then(
        (muligeBehandlingstyper: KTObject[]) => {
          setBehandlingstyper(muligeBehandlingstyper);
          if (muligeBehandlingstyper.some((k) => k.kode === FØRSTEGANG)) {
            setValue("behandlingstype", FØRSTEGANG);
          }
        },
      );
    }
  }, [hovedpart, sakstype, sakstema, behandlingstema]);

  const visArbeidFlereLandEllerUkjent = behandlingstema === MKV.Koder.behandlinger.behandlingstema.ARBEID_FLERE_LAND;

  return (
    <div className="opprettSak">
      <Forms.Select name="sakstype" label="Sakstype" readOnly={låsSakstype} onChange={() => nullstillEtter("sakstype")}>
        {sakstyper.map((elem) => (
          <option key={elem.kode} value={elem.kode}>
            {elem.term}
          </option>
        ))}
      </Forms.Select>
      <Forms.Select name="sakstema" label="Sakstema" onChange={() => nullstillEtter("sakstema")}>
        {sakstemaer.map((elem) => (
          <option key={elem.kode} value={elem.kode}>
            {elem.term}
          </option>
        ))}
      </Forms.Select>
      <Forms.Select
        name="behandlingstema"
        label="Behandlingstema"
        onChange={() => {
          nullstillEtter("behandlingstema");
          setValue("soknadslandFlereLandUkjentHvilke", false);
        }}
      >
        {behandlingstemaer.map((elem) => (
          <option key={elem.kode} value={elem.kode}>
            {elem.term}
          </option>
        ))}
      </Forms.Select>
      <Forms.Select name="behandlingstype" label="Behandlingstype">
        {behandlingstyper.map((elem) => (
          <option key={elem.kode} value={elem.kode}>
            {elem.term}
          </option>
        ))}
      </Forms.Select>
      {skalViseSoknadsperiodeOgLand(
        sakstype,
        sakstema,
        behandlingstema,
        behandlingstype,
        erPensjonistToggleEnabled,
        erPensjonistToggleEnabled_EØS,
      ) && (
        <>
          <Nav.Fieldset legend="Søknadsperiode:" className="opprettnysak__soknadsperiode">
            <Nav.Row className="">
              <Nav.Column xs="6">
                <Forms.Datovelger label="Fra" name="periodeFraOgMed" />
              </Nav.Column>
              <Nav.Column xs="6">
                <Forms.Datovelger label="Til" name="periodeTilOgMed" minDate={Utils.dato.norskStringTilDate(fom)} />
              </Nav.Column>
            </Nav.Row>
          </Nav.Fieldset>
          <Nav.Fieldset
            legend={
              <LabelMedHjelpetekst
                label="I hvilke land skal arbeidet/næringen utføres i?"
                hjelpetekst={
                  visArbeidFlereLandEllerUkjent
                    ? '"Flere land. Ikke kjent hvilke" skal kun benyttes hvis land er ukjent'
                    : undefined
                }
              />
            }
          >
            {visArbeidFlereLandEllerUkjent && (
              <Forms.RadioGroup legend="" hideLegend name="soknadslandFlereLandUkjentHvilke">
                <Nav.Radio disabled={soknadsland?.length > 0} value>
                  Flere land. Ikke kjent hvilke
                </Nav.Radio>
                <Nav.Radio value={false}>Velg land fra liste</Nav.Radio>
              </Forms.RadioGroup>
            )}
            {!flereLandUkjentHvilke && (
              <Nav.Row>
                <Nav.Column xs="12">
                  <Forms.MultiSelect
                    name="soknadsland"
                    label=""
                    redigerbart
                    options={MKV.KTObjects.landkoder.map((item: KTObject) => ({ value: item.kode, label: item.term! }))}
                    className="multiselect"
                    aria-label="I hvilke land skal arbeidet/næringen utføres i?"
                  />
                </Nav.Column>
              </Nav.Row>
            )}
          </Nav.Fieldset>
        </>
      )}
    </div>
  );
}

export default OpprettSak;
