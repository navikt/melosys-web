import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useSelector } from "react-redux";

import MKV, { MKVUtils } from "../../../../melosyskodeverk";
import * as KV from "../../../../kodeverk";
import * as Nav from "../../../../navFrontend";
import * as Utils from "../../../../utils";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";

import { lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";

import {
  konverterLovvalgsbestemmelseTilStegData,
  lagLovvalgsbestemmelse,
  lagLovvalgsperiode,
  lagTilleggBestemmelse,
  slettTilleggBestemmelse,
} from "../../../../felleskomponenter/stegvelger";

import VurderingPeriodeSchema from "./vurderingPeriodeSchema";
import "./vurderingPeriode.less";

export const LOVVALGSBESTEMMELSER_ARBEID_TJENESTEPERSON: KTObject[] = [
  KV.kodeTilObjekt(
    MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3B,
    MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004,
  ),
  KV.kodeTilObjekt(
    MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5,
    MKV.KTObjects.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004,
  ),
];

export const LOVVALGSBESTEMMELSER_NORSK_LOVVALG: KTObject[] = [
  KV.kodeTilObjekt(
    MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A,
    MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004,
  ),
  KV.kodeTilObjekt(
    MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia.KONV_EFTA_STORBRITANNIA_ART13_3A,
    MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia,
  ),
];

interface FormValues {
  lovvalgsbestemmelse?: string;
  forkortLovvalgsperiode?: boolean;
  fomDato?: string;
  tomDato?: string;
}

export interface ValgtLovvalgsperiode {
  fomDato: string;
  tomDato: string;
}

interface Props {
  redigerbart: boolean;
  byggLovvalgsperioder: () => void;
  lovvalgsbestemmelseSomSkalLagres?: string;
  lovvalgsbestemmelseSomSkalVises?: string;
  valgbareLovvalgsbestemmelser?: KTObject[];
  /** Bestemmelsen er valgt i et tidligere steg og vises som tekst. Arbeid i flere land låses uansett. */
  låsLovvalgsbestemmelse?: boolean;
  oppdaterData: (data: unknown) => void;
  slettData: (data?: unknown) => void;
  tilbake: () => void;
  bekreftOgFortsett: () => void;
  aktivtSteg: boolean;
  /** Perioden som kan forkortes. Søknadsperioden brukes hvis ikke satt. */
  grunnperiode?: { fom?: string | null; tom?: string | null };
  /** Lagrer valgt periode før neste steg, for flyter der perioden ikke lagres ved stegovergang. */
  lagrePeriode?: (periode: ValgtLovvalgsperiode) => Promise<unknown>;
}

export function VurderingPeriode({
  redigerbart,
  byggLovvalgsperioder: gjenopprettOpprinneligLovvalgsperiode,
  lovvalgsbestemmelseSomSkalLagres = "",
  lovvalgsbestemmelseSomSkalVises = "",
  valgbareLovvalgsbestemmelser = LOVVALGSBESTEMMELSER_ARBEID_TJENESTEPERSON,
  låsLovvalgsbestemmelse = false,
  oppdaterData,
  slettData,
  tilbake,
  bekreftOgFortsett,
  aktivtSteg,
  grunnperiode,
  lagrePeriode,
}: Props) {
  const søknadsperiode = useSelector(mottatteOpplysningerSelectors.PeriodeSelector);
  const soknadsperiode = grunnperiode ?? søknadsperiode;
  const mottatteOpplysningerFom = soknadsperiode.fom;
  const mottatteOpplysningerTom = soknadsperiode.tom;
  const lovvalgsFomDato = useSelector(lovvalgsperioderSelectors.FomDatoSelector);
  const lovvalgsTomDato = useSelector(lovvalgsperioderSelectors.TomDatoSelector);
  const erArbeidFlereLand =
    useSelector(behandlingerSelectors.BehandlingstemaKodeSelector) ===
    MKV.Koder.behandlinger.behandlingstema.ARBEID_FLERE_LAND;
  const lagretLovvalgsbestemmelse = useSelector(lovvalgsperioderSelectors.LovvalgBestemmelseSelector);
  const lagretTilleggsbestemmelse = useSelector(lovvalgsperioderSelectors.TilleggBestemmelseSelector);
  const låstLovvalgsbestemmelse = erArbeidFlereLand || låsLovvalgsbestemmelse ? lagretLovvalgsbestemmelse : undefined;

  const forkortLovvalgsperiode =
    !redigerbart && Utils.dato.datoDiffPure(mottatteOpplysningerTom, lovvalgsTomDato, "days") !== 0;

  // Utled checkbox-state: hvis lovvalgsperioden er ulik søknadsperioden, er den forkortet
  const harForkortetPeriode =
    lovvalgsFomDato &&
    lovvalgsTomDato &&
    (lovvalgsFomDato !== mottatteOpplysningerFom || lovvalgsTomDato !== mottatteOpplysningerTom);

  const { control, watch, formState, handleSubmit } = useForm<FormValues>({
    // @ts-expect-error - yup schema nullable() matcher ikke FormValues optional field perfekt
    resolver: yupResolver(VurderingPeriodeSchema),
    mode: "onChange",
    context: {
      soknadsperiode,
    },
    defaultValues: {
      forkortLovvalgsperiode: harForkortetPeriode || forkortLovvalgsperiode,
      fomDato: harForkortetPeriode
        ? Utils.dato.formatterDatoTilNorsk(lovvalgsFomDato)
        : Utils.dato.formatterDatoTilNorsk(mottatteOpplysningerFom),
      tomDato: harForkortetPeriode
        ? Utils.dato.formatterDatoTilNorsk(lovvalgsTomDato)
        : Utils.dato.formatterDatoTilNorsk(mottatteOpplysningerTom),
      lovvalgsbestemmelse: låstLovvalgsbestemmelse || lovvalgsbestemmelseSomSkalVises || undefined,
    },
  });

  const formValues = watch();

  useEffect(() => {
    if (lovvalgsbestemmelseSomSkalLagres) {
      oppdaterData(konverterLovvalgsbestemmelseTilStegData(lovvalgsbestemmelseSomSkalLagres));
    }
    return () => {
      slettData();
    };
  }, []);

  const låstLovvalgsbestemmelseTerm = låstLovvalgsbestemmelse
    ? MKVUtils.lovvalgsbestemmelseTilObjekt(låstLovvalgsbestemmelse)?.term || låstLovvalgsbestemmelse
    : undefined;
  const låstTilleggsbestemmelseTerm =
    låsLovvalgsbestemmelse && lagretTilleggsbestemmelse
      ? MKVUtils.lovvalgsbestemmelseTilObjekt(lagretTilleggsbestemmelse)?.term || lagretTilleggsbestemmelse
      : undefined;

  useEffect(() => {
    if (låstLovvalgsbestemmelse) return;
    if (
      formValues.lovvalgsbestemmelse ===
      MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5
    ) {
      oppdaterData(
        lagLovvalgsbestemmelse(MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A),
      );
      oppdaterData(
        lagTilleggBestemmelse(MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5),
      );
    } else if (formValues.lovvalgsbestemmelse) {
      oppdaterData(lagLovvalgsbestemmelse(formValues.lovvalgsbestemmelse));
      slettData(slettTilleggBestemmelse());
    }
  }, [formValues.lovvalgsbestemmelse]);

  const finnValgtPeriode = () => ({
    fomDato: formValues.forkortLovvalgsperiode
      ? Utils.dato.formatterDatoTilISO(formValues.fomDato, null)
      : mottatteOpplysningerFom,
    tomDato: formValues.forkortLovvalgsperiode
      ? Utils.dato.formatterDatoTilISO(formValues.tomDato, null)
      : mottatteOpplysningerTom,
  });

  // Oppdater lovvalgsperioden når brukeren endrer datoer eller checkbox
  useEffect(() => {
    if (redigerbart) {
      const { fomDato, tomDato } = finnValgtPeriode();

      // Bare oppdater hvis vi har gyldige datoer
      if (fomDato && tomDato) {
        oppdaterData(
          lagLovvalgsperiode({
            fomDato,
            tomDato,
          }),
        );
      }
    }
  }, [formValues.forkortLovvalgsperiode, formValues.fomDato, formValues.tomDato, redigerbart]);

  const onCheckboxClick = (checked: boolean) => {
    if (!checked && gjenopprettOpprinneligLovvalgsperiode) {
      gjenopprettOpprinneligLovvalgsperiode();
    }
  };

  const onSubmit = async () => {
    if (lagrePeriode) {
      const { fomDato, tomDato } = finnValgtPeriode();
      if (fomDato && tomDato) await lagrePeriode({ fomDato, tomDato });
    }
    bekreftOgFortsett();
  };

  const fomDatoErGyldig = formValues.fomDato && Utils.dato.formatterDatoTilISO(formValues.fomDato, null);
  const tomDatoErGyldig = formValues.tomDato && Utils.dato.formatterDatoTilISO(formValues.tomDato, null);

  const fom = Utils.dato.formatterDatoTilNorsk(
    (formValues.forkortLovvalgsperiode && fomDatoErGyldig && formValues.fomDato) || soknadsperiode.fom,
  );
  const tom = Utils.dato.formatterDatoTilNorsk(
    (formValues.forkortLovvalgsperiode && tomDatoErGyldig && formValues.tomDato) || soknadsperiode.tom,
  );

  const stegErGyldig = redigerbart && formState.isValid && !!formValues.lovvalgsbestemmelse;

  if (!aktivtSteg) return null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="vurderingPeriode">
      <Nav.Heading level="1" className="stegvelgertittel">
        Lovvalgsbestemmelse og -periode
      </Nav.Heading>
      <Nav.Row className="velgLovvalgsbestemmelse">
        <Nav.Column xs="7">
          {låstLovvalgsbestemmelse ? (
            <>
              <Nav.BodyLong weight="semibold" size="small" className="undertittel">
                Lovvalgsbestemmelse
              </Nav.BodyLong>
              <Nav.BodyLong size="small" data-testid="lovvalgsbestemmelse">
                {låstLovvalgsbestemmelseTerm}
              </Nav.BodyLong>
              {låstTilleggsbestemmelseTerm && (
                <>
                  <Nav.BodyLong weight="semibold" size="small" className="undertittel">
                    Tilleggsbestemmelse
                  </Nav.BodyLong>
                  <Nav.BodyLong size="small" data-testid="tilleggsbestemmelse">
                    {låstTilleggsbestemmelseTerm}
                  </Nav.BodyLong>
                </>
              )}
            </>
          ) : (
            <Forms.RadioGroup
              legend="Velg en lovvalgsbestemmelse"
              name="lovvalgsbestemmelse"
              control={control}
              readOnly={!redigerbart}
            >
              {valgbareLovvalgsbestemmelser.map((bestemmelse) => (
                <Nav.Radio key={bestemmelse.kode} value={bestemmelse.kode}>
                  {bestemmelse.term}
                </Nav.Radio>
              ))}
            </Forms.RadioGroup>
          )}
        </Nav.Column>
      </Nav.Row>
      {redigerbart && (
        <>
          <Nav.BodyLong weight="semibold" size="small" className="undertittel">
            Lovvalgsperiode
          </Nav.BodyLong>
          <Nav.Row className="lovvalgsperiode">
            <Nav.Column xs="6">
              {fom} - {tom}
            </Nav.Column>
          </Nav.Row>
        </>
      )}
      <div className="periodeForkorter">
        <Nav.Row className="forkortLovvalgsperiode">
          <Nav.Column xs="8">
            <Forms.Checkbox
              name="forkortLovvalgsperiode"
              control={control}
              label="Lovvalget innvilges for en kortere periode"
              readOnly={!redigerbart}
              onChange={onCheckboxClick}
            />
          </Nav.Column>
        </Nav.Row>
        {formValues.forkortLovvalgsperiode && (
          <Nav.Row>
            <Nav.Column xs="3">
              <Forms.Datovelger label="Startdato" name="fomDato" control={control} readOnly={!redigerbart} />
            </Nav.Column>
            <Nav.Column xs="3">
              <Forms.Datovelger
                label="Sluttdato"
                name="tomDato"
                control={control}
                readOnly={!redigerbart}
                minDate={Utils.dato.isoStringTilDate(soknadsperiode.fom) || new Date()}
                maxDate={Utils.dato.isoStringTilDate(soknadsperiode.tom)}
              />
            </Nav.Column>
          </Nav.Row>
        )}
      </div>

      <Mui.StegKnapper
        bekreftKnappProps={{
          disabled: !stegErGyldig,
        }}
        tilbakeKnappProps={{
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            tilbake();
          },
          disabled: !redigerbart,
        }}
      />
    </form>
  );
}

export default VurderingPeriode;
