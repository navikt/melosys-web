import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";

import MKV from "../../../../melosyskodeverk";

import * as Nav from "../../../../navFrontend";
import * as Utils from "../../../../utils";
import * as KV from "../../../../kodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Hooks from "../../../../hooks";
import * as Mui from "../../../../felleskomponenter/ui";

import Dokumentliste, {
  BrevDokumentMetadataType,
  SedDokumentMetadataType,
} from "../../../../felleskomponenter/dokumentliste";
import { konverterLovvalgslandTilStegData, lagLovvalgsland } from "../../../../felleskomponenter/stegvelger";

import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { utpekingsperioderOperations, utpekingsperioderSelectors } from "../../../../ducks/utpekingsperioder";
import { redigerbartSelectors } from "../../../../ducks/redigerbart";
import { landkoderSelectors } from "../../../../ducks/landkoder";
import { flytSelectors } from "../../../../ducks/flyt";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";

import VurderingArtikkel13UtpekLandSchema from "./vurderingArtikkel13UtpekLandSchema";

import "./vurderingArtikkel13UtpekLand.less";

type Periode = { fom: string; tom: string };
type Mottakerinstitusjoner = Record<string, { id?: string; kreverMottakerinstitusjon?: boolean } | undefined>;

interface VurderingArtikkel13UtpekLandProps {
  tilstand: { overskrift: string };
  lagreOgUtpek: (data: {
    mottakerinstitusjoner: string[];
    fritekstSed?: string;
    fritekstBrev?: string;
  }) => Promise<unknown>;
  oppdaterData: (data: unknown) => void;
  slettData: () => void;
  tilbake: () => void;
  byggUtpekingsperioder: () => void;
}

const nyUtpekingsperiodeErInnenforSoknadsperioden = (
  soknadsperiode: Periode,
  isoFomDato: string | null,
  isoTomDato: string | null,
) =>
  Utils.dato.erIPeriode(soknadsperiode.fom, soknadsperiode.tom, isoFomDato, "[]") &&
  Utils.dato.erIPeriode(soknadsperiode.fom, soknadsperiode.tom, isoTomDato, "[]");

function VurderingArtikkel13UtpekLand({
  tilstand: { overskrift },
  lagreOgUtpek,
  oppdaterData,
  slettData,
  tilbake,
  byggUtpekingsperioder: gjenopprettOpprinneligUtpekingsperiode,
}: VurderingArtikkel13UtpekLandProps) {
  const dispatch = Hooks.useDispatch();
  const redigerbart = useSelector(redigerbartSelectors.RedigerbartSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const lagretLovvalgsland = useSelector(utpekingsperioderSelectors.LovvalgslandSelector) ?? "";
  const utpekingsperiode = useSelector(utpekingsperioderSelectors.UtpekingsperiodeSelector) ?? {};
  const utpekingsperiodeTom = useSelector(utpekingsperioderSelectors.TomDatoSelector);
  const soknadsperiode: Periode = useSelector(mottatteOpplysningerSelectors.PeriodeSelector);
  const erOffentligArbeidUtland = useSelector(flytSelectors.HarOffentligTjenesteAnnetLandSelector);
  const harLonnetArbeidAnnetLand = useSelector(flytSelectors.HarLonnetArbeidAnnetLand);
  const landMedVesentligEllerRegistrertArbeid: string[] =
    useSelector(avklartefaktaSelectors.LandMedVesentligEllerRegistrertArbeidSelector) || [];
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);
  const [utpekingPending, setUtpekingPending] = useState(false);
  const isMounted = Hooks.useIsMounted();

  const visLandvelger = erOffentligArbeidUtland || harLonnetArbeidAnnetLand;

  const { control, watch, getValues, trigger, formState } = useForm({
    context: { soknadsperiode, validerLovvalgsland: visLandvelger },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingArtikkel13UtpekLandSchema),
    mode: "onChange",
    defaultValues: {
      forkortUtpekingsperiode:
        utpekingsperiodeTom === null
          ? false
          : Utils.dato.datoDiffPure(soknadsperiode.tom, utpekingsperiodeTom, "days") !== 0,
      fomDato: Utils.dato.formatterDatoTilNorsk(utpekingsperiode.fomDato || soknadsperiode.fom),
      tomDato: Utils.dato.formatterDatoTilNorsk(utpekingsperiode.tomDato || soknadsperiode.tom),
      fritekstOrienteringsbrev: useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector),
      kreverMottakerinstitusjon: false,
      fritekstSed: null,
      lovvalgsland: lagretLovvalgsland,
      mottakerinstitusjoner: {},
    },
  });
  const { forkortUtpekingsperiode, fomDato, tomDato, lovvalgsland, fritekstSed, fritekstOrienteringsbrev } = watch();
  const mottakerinstitusjoner: Mottakerinstitusjoner = watch("mottakerinstitusjoner") ?? {};

  const landSomKreverSED = [...new Set([...landMedVesentligEllerRegistrertArbeid, lovvalgsland])];
  const landkoder: KTObject[] = MKV.KTObjects.landkoder;
  const landMedMottakerinstitusjon = landkoder.filter(
    ({ kode }) => kode !== MKV.Koder.landkoder.NO && landSomKreverSED.includes(kode),
  );

  // Lovvalgsland lagres i Redux via steg-data, og det bygger utpekingsperioden på nytt fra søknadsperioden.
  // Perioden oppdateres derfor etterpå, med forsinkelse.
  const oppdaterUtpekingsperiode = () => {
    const verdier = getValues();
    const isoFomDato = Utils.dato.formatterDatoTilISO(verdier.fomDato, null);
    const isoTomDato = Utils.dato.formatterDatoTilISO(verdier.tomDato, null);

    if (!redigerbart || !nyUtpekingsperiodeErInnenforSoknadsperioden(soknadsperiode, isoFomDato, isoTomDato)) {
      return;
    }

    if (!verdier.forkortUtpekingsperiode) {
      dispatch(utpekingsperioderOperations.endrePeriode(soknadsperiode.fom, soknadsperiode.tom));
    } else if (isoTomDato) {
      dispatch(utpekingsperioderOperations.endrePeriode(isoFomDato, isoTomDato));
    } else {
      return;
    }
    if (verdier.lovvalgsland) {
      dispatch(utpekingsperioderOperations.lagre());
    }
  };
  const debouncedOppdaterUtpekingsperiode = useCallback(Utils._debounce(oppdaterUtpekingsperiode, 500), []);

  // Steg-data for lovvalgsland hører til steget mens det er montert
  useEffect(() => {
    if (redigerbart) {
      oppdaterData(konverterLovvalgslandTilStegData(lagretLovvalgsland));
    }
    return () => {
      slettData();
    };
  }, []);

  const endreLovvalgsland = (nyttLand: string) => {
    oppdaterData(lagLovvalgsland(nyttLand));
    debouncedOppdaterUtpekingsperiode();
  };

  const endreForkortUtpekingsperiode = (forkort: boolean) => {
    if (!forkort) {
      gjenopprettOpprinneligUtpekingsperiode();
    }
    debouncedOppdaterUtpekingsperiode();
  };

  const vedKlikkUtpek = async () => {
    if (!(await trigger())) return;

    setUtpekingPending(true);

    if (forkortUtpekingsperiode) {
      dispatch(
        utpekingsperioderOperations.endrePeriode(utpekingsperiode.fomDato, Utils.dato.formatterDatoTilISO(tomDato)),
      );
    }

    await lagreOgUtpek({
      mottakerinstitusjoner: landMedMottakerinstitusjon
        .map(({ kode }) => mottakerinstitusjoner[kode])
        .filter((institusjon) => institusjon?.kreverMottakerinstitusjon)
        .map((institusjon) => institusjon!.id!),
      fritekstSed,
      fritekstBrev: fritekstOrienteringsbrev,
    });

    // Utpeking-operation navigerer til forside, og komponenten kan derfor være unmountet.
    if (isMounted.current) {
      setUtpekingPending(false);
    }
  };

  const pdfDokumenter: (BrevDokumentMetadataType | SedDokumentMetadataType)[] = [
    {
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.ORIENTERING_UTPEKING_UTLAND,
        mottaker: MKV.Koder.mottakerroller.BRUKER,
        begrunnelseKode: null,
        fritekst: fritekstOrienteringsbrev,
      },
    },
    {
      sedType: EKV.Koder.sedtyper.A003,
      sedData: {
        fritekst: fritekstSed,
      },
    },
  ];

  const lovvalgslandetsInstitusjon = mottakerinstitusjoner[lovvalgsland];
  const mottakerInstitusjonKrevesMenErIkkeSatt =
    lovvalgslandetsInstitusjon?.kreverMottakerinstitusjon && !lovvalgslandetsInstitusjon.id;

  const visteFom = forkortUtpekingsperiode ? fomDato : Utils.dato.formatterDatoTilNorsk(soknadsperiode.fom);
  const visteTom = forkortUtpekingsperiode ? tomDato : Utils.dato.formatterDatoTilNorsk(soknadsperiode.tom);

  return (
    <div className="vurderingArtikkel13UtpekLand">
      <Nav.Heading level="1" className="stegvelgertittel">
        {overskrift}
      </Nav.Heading>
      {!visLandvelger && (
        <Nav.Heading size="xsmall">
          <Nav.BodyLong weight="semibold" size="small" className="undertittel">
            Lovvalgsland
          </Nav.BodyLong>
        </Nav.Heading>
      )}
      <Nav.Row>
        <Nav.Column xs="6">
          {visLandvelger && (
            <Forms.LandVelger
              name="lovvalgsland"
              control={control}
              land={land}
              visLandkode
              label="Velg lovvalgsland"
              disabled={!redigerbart}
              onChange={endreLovvalgsland}
            />
          )}
          {!visLandvelger && (
            <div>{lagretLovvalgsland && KV.kodeTilTerm(lagretLovvalgsland, MKV.KTObjects.landkoder)}</div>
          )}
        </Nav.Column>
      </Nav.Row>
      <Nav.Heading size="xsmall">
        <Nav.BodyLong weight="semibold" size="small" className="undertittel">
          Lovvalgsperiode
        </Nav.BodyLong>
      </Nav.Heading>
      <Nav.Row>
        <Nav.Column xs="6">
          {visteFom} - {visteTom}
        </Nav.Column>
      </Nav.Row>
      <Forms.PeriodeForkorter
        control={control}
        redigerbart={redigerbart}
        checkboxFeltnavn="forkortUtpekingsperiode"
        checkboxLabel="Utpekingen gjelder for en kortere periode"
        fomFeltnavn="fomDato"
        tomFeltnavn="tomDato"
        minDate={Utils.dato.norskStringTilDate(soknadsperiode.fom)}
        maxDate={Utils.dato.norskStringTilDate(soknadsperiode.tom)}
        onCheckedChange={endreForkortUtpekingsperiode}
        onFomChange={debouncedOppdaterUtpekingsperiode}
        onTomChange={debouncedOppdaterUtpekingsperiode}
      />
      <Nav.Row className="fritekst">
        <Nav.Column xs="7">
          <Forms.Textarea
            name="fritekstOrienteringsbrev"
            control={control}
            label="Fritekst til orienteringsbrev"
            placeholder="Skriv inn tekst til orienteringsbrevet..."
            readOnly={!redigerbart}
            maxLength={4000}
          />
        </Nav.Column>
      </Nav.Row>
      {redigerbart && (
        <Nav.Row className="fritekst">
          <Nav.Column xs="7">
            <Forms.Textarea name="fritekstSed" control={control} label="Ytterligere informasjon til SED (valgfri)" />
          </Nav.Column>
        </Nav.Row>
      )}
      <Nav.Row className="mottakerinstitusjoner">
        <Nav.Column xs="7">
          {landMedMottakerinstitusjon.map(({ kode, term }) => (
            <Forms.Mottakerinstitusjonvelger
              key={kode}
              control={control}
              redigerbart={redigerbart}
              bucType={EKV.Koder.buctyper.legislation.LA_BUC_02}
              landkode={kode}
              name={`mottakerinstitusjoner.${kode}.id`}
              kreverFeltnavn={`mottakerinstitusjoner.${kode}.kreverMottakerinstitusjon`}
              label={`Velg institusjon i ${term} som skal motta SED`}
              shouldUnregister
            />
          ))}
        </Nav.Column>
      </Nav.Row>
      <Nav.Row>
        <Nav.Column xs="7">
          {redigerbart && !mottakerInstitusjonKrevesMenErIkkeSatt && (
            <Dokumentliste behandlingID={behandlingID} dokumenter={pdfDokumenter} validateOnClick={trigger} />
          )}
        </Nav.Column>
      </Nav.Row>
      <Mui.StegKnapper
        bekreftKnappProps={{
          onClick: vedKlikkUtpek,
          loading: utpekingPending,
          disabled: !redigerbart || !formState.isValid,
        }}
        bekreftTekst="Fatt vedtak"
        tilbakeKnappProps={{ onClick: tilbake, disabled: !redigerbart }}
      />
    </div>
  );
}

export default VurderingArtikkel13UtpekLand;
