import { yupResolver } from "@hookform/resolvers/yup";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FieldValue, useForm } from "react-hook-form";
import {
  useFeltlisteMedRadvalidering,
  useRadvalideringVedListeendring,
} from "../../../hooks/useRadvalideringVedListeendring";
import { useSelector } from "react-redux";
import * as Mui from "../../../felleskomponenter/ui";
import * as Nav from "../../../navFrontend";
import * as Api from "../../../services/api";
import * as Utils from "../../../utils";

import { behandlingerSelectors } from "../../../ducks/behandlinger";

import { redigerbartSelectors } from "../../../ducks/redigerbart";
import { useAsyncCallbackState } from "../../../hooks";
import { STATUS } from "../../../services";

import { BOOLSK_STRING } from "../../../constants";
import LabelMedHjelpetekst from "../../../felleskomponenter/labelMedHjelpetekst";
import { Inntektskilder } from "../../../felleskomponenter/trygdeavgift/komponenter/inntektskilder";
import {
  Feilmelding,
  feilMeldingBlokkerer,
  finnAktivFeilmeldingEuEøs,
} from "../../../felleskomponenter/trygdeavgift/komponenter/meldinger";
import { Skatteforholdsperioder } from "../../../felleskomponenter/trygdeavgift/komponenter/skatteforholdsperioder";
import TrygdeavgiftsperioderTabell from "../../../felleskomponenter/trygdeavgift/komponenter/trygdeavgiftsperioderTabell";
import {
  FormValuesProps,
  Inntektskilde,
  Skatteforhold,
} from "../../../felleskomponenter/trygdeavgift/komponenter/types";
import MKV from "../../../melosyskodeverk";
import { BeregnetTrygdeavgift, TrygdeavgiftsgrunnlagDto } from "../../../services/modules/trygdeavgift";
import { erOrdinaerBeregning } from "../../../felleskomponenter/trygdeavgift/komponenter/beregningsforklaring";
import "./vurderingTrygdeavgift.less";
import vurderingTrygdeavgiftSchema from "./vurderingTrygdeavgiftSchema";

import { erBrukerSkattepliktigIHelePerioden } from "../../aarsavregning/stegKomponenter/vurderingAarsavregning/utils";
import { useFeatureToggle } from "../../../featuretoggle";
import { MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER } from "../../../featuretoggle/toggleNavn";
import { fagsakSelectors } from "../../../ducks/fagsaker";
import { lovvalgsperioderSelectors } from "../../../ducks/lovvalgsperioder";
import { harPerioderFraTidligereÅr } from "../../../services/modules/medlemavfolketrygden/medlemskapsperioder";
import { Avgiftspliktigperiode } from "../../../services/modules/types/periodeTyper";

interface Props {
  bekreft: () => void;
  tilbake: () => void;
  aktivtSteg: boolean;
  oppdaterStatus: (isValid: boolean) => void;
  // Bare Avtaleland: steget er FERDIG i melosys-trygdeavtale, og siste lagring av lovvalgsperioden virket.
  gyldigTrygdeavtaleSteg?: boolean;
}

const { NY_VURDERING, MANGLENDE_INNBETALING_TRYGDEAVGIFT } = MKV.Koder.behandlinger.behandlingstyper;

export function VurderingTrygdeavgift({ bekreft, tilbake, aktivtSteg, oppdaterStatus, gyldigTrygdeavtaleSteg }: Props) {
  const redigerbart = useSelector(redigerbartSelectors.RedigerbartSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const sakstype = useSelector(fagsakSelectors.SakstypeKodeSelector);
  const lovvalgsperiode = useSelector(lovvalgsperioderSelectors.PeriodeSelector);
  const tidligereLovvalgsperioder = useSelector(lovvalgsperioderSelectors.LovvalgsperioderSelector);
  const lovvalgsperioderStatus = useSelector(lovvalgsperioderSelectors.LovvalgsperioderStatusSelector);
  const erEuEøs = sakstype === MKV.Koder.sakstyper.EU_EOS;
  const erAvtaleland = sakstype === MKV.Koder.sakstyper.TRYGDEAVTALE;

  const skalIkkeViseTidligerePerioderToggle =
    useFeatureToggle(MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER) ?? false;

  const [feil, setFeil] = useState<string | undefined>(undefined);
  const [lagrePending, setLagrePending] = useState(false);
  const [harEndretLovvalgsperiode, setHarEndretLovvalgsperiode] = useState<boolean | undefined>(undefined);
  const [lagretTrygdeavgift, setTrygdeavgift] = useAsyncCallbackState(
    () => Api.Trygdeavgift.hentBeregnetTrygdeavgift(behandlingID),
    undefined,
    [behandlingID, lovvalgsperioderStatus === STATUS.OK],
  );

  const ingenTrygdeavgiftÅVise = lagretTrygdeavgift?.trygdeavgiftsperioder.every(
    (periode) => periode.avgiftPerMd === 0 && erOrdinaerBeregning(periode.beregningsregel),
  );

  const formattedDefaultPeriode = () => {
    const justertFom = skalIkkeViseTidligerePerioderToggle
      ? Utils.dato.justerDatoHvisTidligereÅr(lovvalgsperiode?.fom)
      : lovvalgsperiode?.fom;

    return {
      fomDato: Utils.dato.formatterDatoTilNorsk(justertFom),
      tomDato: Utils.dato.formatterDatoTilNorsk(lovvalgsperiode?.tom),
    };
  };

  const forrigeLovvalgsperiode = useRef(lovvalgsperiode);

  const erÅpenSluttDato = !lovvalgsperiode?.tom;
  const erNyVurderingEllerManglendeInnbetaling =
    behandlingstype === NY_VURDERING || behandlingstype === MANGLENDE_INNBETALING_TRYGDEAVGIFT;

  const radvalidering = useRadvalideringVedListeendring();
  const {
    control,
    watch,
    formState: { isValid: formIsValid, isValidating },
    trigger,
  } = useForm({
    resolver: radvalidering.resolver(yupResolver(vurderingTrygdeavgiftSchema)),
    context: { lovvalgsperioder: lovvalgsperiode, erÅpenSluttDato },
    mode: "onChange",
    defaultValues: {
      skatteforholdsperioder: [{}],
      inntektskilder: [],
    } as FieldValue<FormValuesProps>,
  });
  const {
    fields: skattFields,
    append: skattAppend,
    remove: skattRemove,
    replace: resetSkatteforholdsperioder,
  } = useFeltlisteMedRadvalidering({ control: control as any, name: "skatteforholdsperioder" }, radvalidering) as any;
  const {
    fields: inntektFields,
    append: inntektAppend,
    remove: inntektRemove,
    update: inntektUpdate,
    replace: resetInntektskilder,
  } = useFeltlisteMedRadvalidering({ control: control as any, name: "inntektskilder" }, radvalidering) as any;
  const formValues = watch();

  const trygdeavgiftErIkkeTom = !Utils._isEmpty(lagretTrygdeavgift?.trygdeavgiftsperioder);

  const innvilgedeLovvalgsperioder = tidligereLovvalgsperioder.filter(
    (periode) => periode.innvilgelsesResultat === MKV.Koder.innvilgelsesResultat.INNVILGET,
  );
  const skalIkkeBeregneForelopigTrygdeavgift =
    skalIkkeViseTidligerePerioderToggle &&
    innvilgedeLovvalgsperioder.length > 0 &&
    innvilgedeLovvalgsperioder.every((periode) => new Date(periode.tomDato).getFullYear() < new Date().getFullYear());

  const skalViseSkatteforholdOgInntektsperioder =
    !skalIkkeViseTidligerePerioderToggle ||
    (trygdeavgiftErIkkeTom && !redigerbart) ||
    !skalIkkeBeregneForelopigTrygdeavgift;

  const aktivFeilmeldingType = skalViseSkatteforholdOgInntektsperioder
    ? finnAktivFeilmeldingEuEøs(formValues?.inntektskilder, formValues?.skatteforholdsperioder, lovvalgsperiode)
    : undefined;

  const harLovvalgsperiodeFraTidligereÅr = harPerioderFraTidligereÅr(
    tidligereLovvalgsperioder as Avgiftspliktigperiode[],
  );
  const beregningErGyldig = formIsValid && !feilMeldingBlokkerer(aktivFeilmeldingType);

  const stegErGyldig =
    (formIsValid || skalIkkeBeregneForelopigTrygdeavgift) && !feilMeldingBlokkerer(aktivFeilmeldingType) && !feil;
  const skalBeregneForelopigTrygdeavgift =
    stegErGyldig &&
    !erBrukerSkattepliktigIHelePerioden(formValues.skatteforholdsperioder) &&
    formValues?.inntektskilder.some(
      (inntektskilde: Inntektskilde) => inntektskilde.bruttoInntekt && inntektskilde.bruttoInntekt !== 0,
    );

  const harBeregnetForeløpigTrygdeavgift =
    !skalBeregneForelopigTrygdeavgift || trygdeavgiftErIkkeTom || skalIkkeBeregneForelopigTrygdeavgift;
  const skalViseInntektskilder =
    !erBrukerSkattepliktigIHelePerioden(formValues.skatteforholdsperioder) && !erÅpenSluttDato;

  useEffect(() => {
    const forrige = forrigeLovvalgsperiode.current;
    forrigeLovvalgsperiode.current = lovvalgsperiode;

    if (erEuEøs) {
      const harEksisterendeVerdier =
        formValues.skatteforholdsperioder?.some((s: Skatteforhold) => s.skatteplikttype) ||
        formValues.inntektskilder?.some((i: Inntektskilde) => i.bruttoInntekt);

      if (harEksisterendeVerdier) {
        const erEndret = forrige?.fom !== lovvalgsperiode?.fom || forrige?.tom !== lovvalgsperiode?.tom;

        // Som FTRL, der API-et tømmer grunnlaget når perioden endres.
        if (redigerbart && erEndret) {
          setTrygdeavgift(undefined);
          if (erNyVurderingEllerManglendeInnbetaling) {
            hentOpprinneligTrygdeavgiftsgrunnlag();
          } else {
            håndterLagretTrygdeavgiftsgrunnlag({ skatteforholdsperioder: [], inntektskilder: [] });
          }
          setHarEndretLovvalgsperiode(true);
        }
        return;
      }
    }

    Api.Trygdeavgift.hentBeregnetTrygdeavgift(behandlingID).then((beregnetTrygdeavgift) => {
      if (
        erNyVurderingEllerManglendeInnbetaling &&
        beregnetTrygdeavgift.trygdeavgiftsgrunnlag.skatteforholdsperioder.length === 0
      ) {
        hentOpprinneligTrygdeavgiftsgrunnlag();
      } else {
        håndterTrygdeavgiftsberegning(beregnetTrygdeavgift);
      }
    });

    if (!redigerbart) {
      return;
    }

    if (harEndretLovvalgsperiode === undefined) {
      setHarEndretLovvalgsperiode(false);
    } else {
      setHarEndretLovvalgsperiode(true);
    }

    if (erÅpenSluttDato) {
      setTrygdeavgift(undefined);
    }
  }, [lovvalgsperiode]);

  const håndterLagretTrygdeavgiftsgrunnlag = (trygdeavgiftsgrunnlag: TrygdeavgiftsgrunnlagDto) => {
    const { inntektskilder, skatteforholdsperioder } = trygdeavgiftsgrunnlag;
    const sorterteInntekstkilder = inntektskilder?.sort(Utils.dato.sorterEtterISOFomDato);
    const sorterteSkatteforhold = skatteforholdsperioder?.sort(Utils.dato.sorterEtterISOFomDato);
    resetSkatteforholdsperioder(
      !Utils._isEmpty(sorterteSkatteforhold)
        ? sorterteSkatteforhold.map((skatteforhold) => ({
            fomDato: Utils.dato.formatterDatoTilNorsk(skatteforhold.fomDato),
            tomDato: Utils.dato.formatterDatoTilNorsk(skatteforhold.tomDato),
            skatteplikttype: skatteforhold.skatteplikttype,
          }))
        : [formattedDefaultPeriode()],
    );
    resetInntektskilder(
      !Utils._isEmpty(sorterteInntekstkilder)
        ? sorterteInntekstkilder.map((inntektskilde) => ({
            kildetype: inntektskilde.type,
            arbAvgBetales:
              inntektskilde.arbeidsgiversavgiftBetales !== null
                ? Utils.streng.boolTilUppercaseStreng(inntektskilde.arbeidsgiversavgiftBetales)
                : "FALSE",
            bruttoInntekt: inntektskilde.avgiftspliktigInntekt,
            fomDato: Utils.dato.formatterDatoTilNorsk(inntektskilde.fomDato),
            tomDato: Utils.dato.formatterDatoTilNorsk(inntektskilde.tomDato),
            erMaanedsbelop: Utils.streng.boolTilUppercaseStreng(inntektskilde.erMaanedsbelop),
          }))
        : [{ ...formattedDefaultPeriode(), erMaanedsbelop: BOOLSK_STRING.SANN }],
    );
  };

  const håndterTrygdeavgiftsberegning = (beregnetTrygdeavgift: BeregnetTrygdeavgift) => {
    setTrygdeavgift(beregnetTrygdeavgift);
    const lagretTrygdeavgiftsgrunnlag = beregnetTrygdeavgift.trygdeavgiftsgrunnlag;
    håndterLagretTrygdeavgiftsgrunnlag(lagretTrygdeavgiftsgrunnlag);
  };

  const hentOpprinneligTrygdeavgiftsgrunnlag = () => {
    Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag(behandlingID).then(håndterLagretTrygdeavgiftsgrunnlag);
  };

  useEffect(() => {
    oppdaterStatus(stegErGyldig && harBeregnetForeløpigTrygdeavgift);
  }, [stegErGyldig, harBeregnetForeløpigTrygdeavgift]);

  const beregnTrygdeavgiftsperioder = useCallback(
    (formVerdier: FieldValue<FormValuesProps>) => {
      setFeil(undefined);
      setLagrePending(true);

      if (skalIkkeBeregneForelopigTrygdeavgift && skalIkkeViseTidligerePerioderToggle) {
        setTrygdeavgift(undefined);
        setLagrePending(false);
      } else {
        Api.Trygdeavgift.beregnTrygdeavgiftsperioder(behandlingID, {
          skatteforholdsperioder: formVerdier.skatteforholdsperioder.map((skatteforhold: Skatteforhold) => ({
            fomDato: Utils.dato.formatterDatoTilISO(skatteforhold.fomDato),
            tomDato: Utils.dato.formatterDatoTilISO(skatteforhold.tomDato, null),
            skatteplikttype: skatteforhold.skatteplikttype,
          })),
          inntektskilder: erBrukerSkattepliktigIHelePerioden(formVerdier.skatteforholdsperioder)
            ? []
            : formVerdier.inntektskilder.map((inntektskilde: Inntektskilde) => ({
                type: inntektskilde.kildetype,
                arbeidsgiversavgiftBetales: Utils.streng.uppercaseStrengTilBool(inntektskilde.arbAvgBetales) || false,
                avgiftspliktigInntekt: inntektskilde.bruttoInntekt,
                fomDato: Utils.dato.formatterDatoTilISO(inntektskilde.fomDato),
                tomDato: Utils.dato.formatterDatoTilISO(inntektskilde.tomDato, null),
                erMaanedsbelop: true,
              })),
        })
          .then((beregnetTrygdeavgift) => {
            setFeil(undefined);
            setTrygdeavgift(beregnetTrygdeavgift);
          })
          .catch((error) => setFeil(mapFeilmelding(error)))
          .finally(() => setLagrePending(false));
      }
    },
    [behandlingID, skalIkkeBeregneForelopigTrygdeavgift, skalIkkeViseTidligerePerioderToggle],
  );

  const mapFeilmelding = (error: any) => {
    const feilmelding = "Finner ikke trygdeavgiftssats. Melosys har ikke satser for årene før 2014.";

    const ingenGjeldendeSats = error.body?.feilkoder?.some((feilkode: string) =>
      feilkode.startsWith("Ingen gjeldende sats finnes for perioden"),
    );

    if (ingenGjeldendeSats) return feilmelding;

    return error.body?.feilkoder || error.body?.message || error;
  };

  const debounceBeregnTrygdeavgiftsperioder = useMemo(
    () =>
      Utils._debounce((formVerdier: FormValuesProps, isValid: boolean) => {
        if (isValid) {
          beregnTrygdeavgiftsperioder(formVerdier);
        }
      }, 500),
    [beregnTrygdeavgiftsperioder],
  );

  useEffect(() => {
    return () => debounceBeregnTrygdeavgiftsperioder.cancel();
  }, [debounceBeregnTrygdeavgiftsperioder]);

  useEffect(() => {
    if (redigerbart && aktivtSteg && !isValidating && !erÅpenSluttDato) {
      debounceBeregnTrygdeavgiftsperioder(formValues, beregningErGyldig);
    }
  }, [aktivtSteg, beregningErGyldig, debounceBeregnTrygdeavgiftsperioder, erÅpenSluttDato, isValidating, redigerbart]);

  useEffect(() => {
    if (redigerbart && aktivtSteg) {
      formValues?.skatteforholdsperioder?.forEach((_periode: any, index: number) => {
        trigger(`skatteforholdsperioder[${index}].fomDato`);
        trigger(`skatteforholdsperioder[${index}].tomDato`);
        trigger(`skatteforholdsperioder[${index}].skatteplikttype`);
      });
      formValues?.inntektskilder?.forEach((_periode: any, index: number) => {
        trigger(`inntektskilder[${index}].fomDato`);
        trigger(`inntektskilder[${index}].tomDato`);
      });
      if (!erÅpenSluttDato && (feil || harEndretLovvalgsperiode)) {
        debounceBeregnTrygdeavgiftsperioder(formValues, beregningErGyldig);
        setHarEndretLovvalgsperiode(false);
      }
    }
  }, [aktivtSteg, harEndretLovvalgsperiode]);

  if (!aktivtSteg) return null;

  const visFeilFraLagring = feil && formIsValid && !feilMeldingBlokkerer(aktivFeilmeldingType);

  const gyldigSteg = redigerbart && stegErGyldig && harBeregnetForeløpigTrygdeavgift;
  const tilbakeKnappProps = { onClick: tilbake, disabled: !redigerbart };

  return (
    <div className="vurderingTrygdeavgift">
      <Nav.Heading level="1" className="stegvelgertittel">
        Trygdeavgift
      </Nav.Heading>

      {erNyVurderingEllerManglendeInnbetaling && !skalIkkeViseTidligerePerioderToggle && redigerbart && (
        <Nav.BodyLong size="small" className="alert--spacing-bottom">
          Ved ny vurdering vises tidligere perioder med skatteforhold og inntekt. Gjør nødvendige endringer eller legg
          til en ny periode.
        </Nav.BodyLong>
      )}

      {skalIkkeViseTidligerePerioderToggle && harLovvalgsperiodeFraTidligereÅr && redigerbart && (
        <Nav.Alert variant="warning" size="small" className="alert--spacing-bottom">
          Trygdeavgift for tidligere år skal fastsettes på årsavregning. Du skal derfor ikke oppgi skatte- og
          inntektsperioder for tidligere år i denne behandlingen.
        </Nav.Alert>
      )}

      {!erÅpenSluttDato && skalViseSkatteforholdOgInntektsperioder && (
        <>
          <Nav.Heading size="xsmall">Oppgi informasjon om brukers skatteforhold</Nav.Heading>
          <Skatteforholdsperioder
            formValues={formValues}
            redigerbart={redigerbart}
            remove={skattRemove}
            append={skattAppend}
            control={control}
            defaultPeriode={formattedDefaultPeriode()}
            fields={skattFields}
          />
        </>
      )}

      {skalViseInntektskilder && skalViseSkatteforholdOgInntektsperioder && (
        <>
          <LabelMedHjelpetekst
            label="Oppgi informasjon om brukers inntekt"
            hjelpetekst="Hvis bruker har flere inntekter, f.eks. fra Norge og fra utlandet, så må de legges til enkeltvis."
            undertittel
          />
          <Inntektskilder
            formValues={formValues}
            redigerbart={redigerbart}
            update={inntektUpdate}
            remove={inntektRemove}
            append={inntektAppend}
            control={control}
            defaultPeriode={formattedDefaultPeriode()}
            fields={inntektFields}
            medlemskapsTypeErPliktig={true}
            bestemmelse={undefined}
          />
        </>
      )}

      <Feilmelding type={aktivFeilmeldingType} />

      {trygdeavgiftErIkkeTom && !ingenTrygdeavgiftÅVise && stegErGyldig && (
        <>
          <Nav.Heading size="xsmall">Foreløpig beregnet trygdeavgift</Nav.Heading>
          <TrygdeavgiftsperioderTabell
            lagrePending={lagrePending}
            perioder={lagretTrygdeavgift?.trygdeavgiftsperioder}
            beregningsforklaringer={lagretTrygdeavgift?.beregningsforklaringer}
          />
        </>
      )}

      {visFeilFraLagring && (
        <Nav.Alert variant="error" className="infomelding">
          {feil}
        </Nav.Alert>
      )}

      {!erÅpenSluttDato &&
        !skalBeregneForelopigTrygdeavgift &&
        stegErGyldig &&
        !skalIkkeBeregneForelopigTrygdeavgift && (
          <Nav.Alert variant="info" className="infomelding">
            Trygdeavgift skal ikke betales til NAV
          </Nav.Alert>
        )}

      {erÅpenSluttDato && (
        <Nav.Alert variant="info" className="infomelding">
          Trygdeavgift kan ikke beregnes for lovvalgsperiode uten sluttdato. Hvis personen skal betale trygdeavgift til
          NAV må du angi sluttdato på lovvalgsperiode.
        </Nav.Alert>
      )}

      {erAvtaleland ? (
        // melosys-trygdeavtale legger til neste steg først når dette steget er FERDIG.
        <Mui.StegKnapper
          bekreftKnappProps={{ onClick: bekreft, disabled: !gyldigSteg || !gyldigTrygdeavtaleSteg }}
          tilbakeKnappProps={tilbakeKnappProps}
        />
      ) : (
        <Mui.StegKnapper
          bekreftKnappProps={{ onClick: bekreft, disabled: !gyldigSteg }}
          tilbakeKnappProps={tilbakeKnappProps}
        />
      )}
    </div>
  );
}
