import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";

import MKV from "../../../../melosyskodeverk";

import * as Nav from "../../../../navFrontend";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Forms from "../../../../felleskomponenter/forms";
import Dokumentliste, {
  BrevDokumentMetadataType,
  SedDokumentMetadataType,
} from "../../../../felleskomponenter/dokumentliste";
import VedleggVelger from "../../../../felleskomponenter/vedleggvelger";
import VedleggTable from "../../../../felleskomponenter/vedleggTable";
import { useDispatch, useIsMounted } from "../../../../hooks";
import {
  BrevVedleggInterface,
  BrevVedleggVisningstabellInterface,
  TilgjengeligStandardvedlegg,
} from "../../../../services/modules/dokumenter-v2";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { dokumenterSelectors } from "../../../../ducks/dokumenter";
import { feiletResponsOperations } from "../../../../ducks/feiletRespons";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";

import vurderingVideresendSchema from "../vurderingVideresendSchema";
import "./vurderingVideresend.less";

const A008_FORMAAL = "arbeid_flere_land";

interface VurderingVideresendProps {
  redigerbart: boolean;
  videresendSoknad: (
    mottakerinstitusjon: string,
    fritekst: string,
    ytterligereInformasjonSed: string,
    a008Formaal: string,
    vedlegg: { journalpostID: string; dokumentID: string }[],
  ) => Promise<unknown>;
  tilbake: () => void;
}

export function VurderingVideresend({ redigerbart, videresendSoknad, tilbake }: VurderingVideresendProps) {
  const dispatch = useDispatch();
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector) as number;
  const bostedsland = useSelector(avklartefaktaSelectors.BostedslandSelector);
  const flereLandUkjentHvilke = useSelector(mottatteOpplysningerSelectors.SoknadslandFlereLandUkjentHvilkeSelector);
  const fysiskeDokumenter = useSelector(dokumenterSelectors.AlleFysiskeDokumentSelector);

  const { control, handleSubmit, formState } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(vurderingVideresendSchema),
    mode: "onTouched",
    defaultValues: {
      orienteringsbrevFritekst: "",
      ytterligereInformasjonSed: "",
    },
  });
  const [orienteringsbrevFritekst, ytterligereInformasjonSed] = useWatch({
    control,
    name: ["orienteringsbrevFritekst", "ytterligereInformasjonSed"],
  });

  const pdfDokumenter: (BrevDokumentMetadataType | SedDokumentMetadataType)[] = [
    {
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.ORIENTERING_VIDERESENDT_SOEKNAD,
        mottaker: MKV.Koder.mottakerroller.BRUKER,
        fritekst: orienteringsbrevFritekst,
      },
    },
    {
      sedType: EKV.Koder.sedtyper.A008,
      sedData: {
        fritekst: ytterligereInformasjonSed,
        a008Formaal: A008_FORMAAL,
      },
    },
  ] as (BrevDokumentMetadataType | SedDokumentMetadataType)[];

  const [videresendPending, setVideresendPending] = useState(false);
  const [valgteVedlegg, setValgteVedlegg] = useState<BrevVedleggInterface>({
    saksvedlegg: [],
    standardvedlegg: null,
  });

  const tilgjengeligeStandardvedlegg: TilgjengeligStandardvedlegg[] = []; // TODO: Skal implementeres i MELOSYS-7071

  const isMounted = useIsMounted();

  const resetFeiletRespons = () => dispatch(feiletResponsOperations.resetFeiletRespons());

  // Nullstill eventuelle feilmeldinger når steget vises
  useEffect(() => {
    resetFeiletRespons();
  }, []);

  const handleVedleggChange = (nyeVedlegg: BrevVedleggVisningstabellInterface) => {
    resetFeiletRespons();
    setValgteVedlegg({ saksvedlegg: nyeVedlegg.saksvedlegg, standardvedlegg: null });
  };

  const onSubmit = async (values: FieldValues) => {
    setVideresendPending(true);

    const vedlegg = valgteVedlegg.saksvedlegg.map(({ journalpostID, dokumentID }) => ({ journalpostID, dokumentID }));
    await videresendSoknad(
      values.mottakerinstitusjon,
      values.orienteringsbrevFritekst,
      values.ytterligereInformasjonSed,
      A008_FORMAAL,
      vedlegg,
    );

    // Videresend-operation navigerer til forside, og komponenten kan derfor være unmountet.
    if (isMounted.current) {
      setVideresendPending(false);
    }
  };

  return (
    <div className="videresendSoknad">
      <form onSubmit={handleSubmit(onSubmit)}>
        <Nav.Heading level="1" className="stegvelgertittel">
          Videresending av søknad
        </Nav.Heading>
        {redigerbart && flereLandUkjentHvilke && (
          <Nav.Row>
            <Nav.Column xs="8">
              <Nav.Alert variant="warning" className="videresendSoknad__warning">
                <span>
                  Land er satt til{" "}
                  <em>
                    <strong>Flere land. Ikke kjent hvilke.</strong>
                  </em>{" "}
                  Arbeidsland vil derfor ikke bli oppgitt i SED A008. Du kan endre dette under sidemenypunkt "Periode og
                  land".
                </span>
              </Nav.Alert>
            </Nav.Column>
          </Nav.Row>
        )}

        <Nav.Row>
          <Nav.Column xs="8">
            <Forms.Textarea
              name="orienteringsbrevFritekst"
              control={control}
              label="Fritekst til orienteringsbrev"
              placeholder="Skriv inn tekst til orienteringsbrevet..."
              readOnly={!redigerbart}
              maxLength={4000}
            />
          </Nav.Column>
        </Nav.Row>
        <Nav.Row>
          <Nav.Column xs="8">
            <Forms.Textarea
              name="ytterligereInformasjonSed"
              control={control}
              label="Ytterligere informasjon (valgfritt)"
              description="Denne teksten legges ved i SED A008"
              placeholder="Skriv inn ytterligere informasjon..."
              readOnly={!redigerbart}
              maxLength={500}
            />
          </Nav.Column>
        </Nav.Row>
        <Nav.Row className="mottakerinstitusjoner">
          <Nav.Column xs="8">
            <Forms.Mottakerinstitusjonvelger
              control={control}
              redigerbart={redigerbart}
              landkode={bostedsland?.kode ?? ""}
              bucType={EKV.Koder.buctyper.legislation.LA_BUC_03}
            />
          </Nav.Column>
        </Nav.Row>
        <Nav.Row>
          <Nav.Column xs="8">
            {redigerbart && <Dokumentliste dokumenter={pdfDokumenter} behandlingID={behandlingID} />}
          </Nav.Column>
        </Nav.Row>
        {redigerbart && (
          <Nav.Row>
            <Nav.Column xs="6">
              <VedleggTable
                valgteVedlegg={{ saksvedlegg: valgteVedlegg.saksvedlegg, standardvedlegg: [] }}
                label="Vedlegg til SED"
                setValgteVedlegg={handleVedleggChange}
                redigerbart={redigerbart}
              />
              <VedleggVelger
                valgteVedlegg={valgteVedlegg}
                onChange={handleVedleggChange}
                onOpen={resetFeiletRespons}
                dokumenter={fysiskeDokumenter}
                redigerbart={redigerbart}
                standardvedlegg={tilgjengeligeStandardvedlegg}
              />
            </Nav.Column>
          </Nav.Row>
        )}
        <Nav.Row>
          <Nav.Column xs="6" className="fane__fot">
            <Mui.StegKnapper
              bekreftKnappProps={{
                loading: videresendPending,
                disabled: !redigerbart || !formState.isValid,
              }}
              bekreftTekst="Videresend søknad"
              tilbakeKnappProps={{
                onClick: (e: React.MouseEvent) => {
                  e.preventDefault();
                  tilbake();
                },
                disabled: !redigerbart,
              }}
            />
          </Nav.Column>
        </Nav.Row>
      </form>
    </div>
  );
}

export default VurderingVideresend;
