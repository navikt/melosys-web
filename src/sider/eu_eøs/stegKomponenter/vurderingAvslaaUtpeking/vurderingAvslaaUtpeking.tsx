import { useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";

import * as Nav from "../../../../navFrontend";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Hooks from "../../../../hooks";

import Dokumentliste, { SedDokumentMetadataType } from "../../../../felleskomponenter/dokumentliste";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { landkoderSelectors } from "../../../../ducks/landkoder";

import VurderingAvslaaUtpekingSchema from "./vurderingAvslaaUtpekingSchema";

interface AvvisUtpekingBody {
  fritekst: string | null;
  nyttLovvalgsland: string | null;
  begrunnelseUtenlandskMyndighet: string;
  vilSendeAnmodningOmMerInformasjon: boolean;
}

interface VurderingAvslaaUtpekingProps {
  redigerbart: boolean;
  avvisUtpeking: (body: AvvisUtpekingBody) => Promise<unknown>;
  tilbake: () => void;
}

function VurderingAvslaaUtpeking({ redigerbart, avvisUtpeking, tilbake }: VurderingAvslaaUtpekingProps) {
  const [avslagPending, setAvslagPending] = useState(false);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);
  const isMounted = Hooks.useIsMounted();

  const { control, watch, trigger, handleSubmit, formState } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingAvslaaUtpekingSchema),
    mode: "onChange",
    defaultValues: {
      begrunnelseUtenlandskMyndighet: "",
      vilSendeAnmodningOmMerInformasjon: undefined,
      nyttLovvalgsland: "",
      fritekst: "",
    },
  });
  const { fritekst, nyttLovvalgsland, begrunnelseUtenlandskMyndighet, vilSendeAnmodningOmMerInformasjon } = watch();

  const pdfDokumenter: SedDokumentMetadataType[] = [
    {
      sedType: EKV.Koder.sedtyper.A004,
      sedData: {
        fritekst,
        nyttLovvalgsland,
        begrunnelseUtenlandskMyndighet,
        vilSendeAnmodningOmMerInformasjon: vilSendeAnmodningOmMerInformasjon ?? false,
      },
    },
  ];

  const avsluttOgSendSed = async (values: FieldValues) => {
    setAvslagPending(true);

    await avvisUtpeking({
      fritekst: values.fritekst || null,
      nyttLovvalgsland: values.nyttLovvalgsland || null,
      begrunnelseUtenlandskMyndighet: values.begrunnelseUtenlandskMyndighet,
      vilSendeAnmodningOmMerInformasjon: values.vilSendeAnmodningOmMerInformasjon,
    });

    // avvis-operation navigerer til forside, og komponenten kan derfor være unmountet.
    if (isMounted.current) {
      setAvslagPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(avsluttOgSendSed)}>
      <Nav.Heading level="1" className="stegvelgertittel">
        Avvis utpeking — informasjon til SED
      </Nav.Heading>
      {redigerbart && (
        <>
          <Forms.Textarea
            label="Begrunnelse til utenlandsk myndighet (engelsk)"
            name="begrunnelseUtenlandskMyndighet"
            control={control}
          />
          <Forms.RadioGroup
            legend="Anmodning om mer informasjon vil bli sendt"
            name="vilSendeAnmodningOmMerInformasjon"
            control={control}
          >
            <Nav.Radio value={true}>Ja</Nav.Radio>
            <Nav.Radio value={false}>Nei</Nav.Radio>
          </Forms.RadioGroup>
          <Forms.LandVelger
            name="nyttLovvalgsland"
            land={land}
            visLandkode
            label="Foreslå nytt lovvalgsland (valgfri)"
            control={control}
          />
          <Forms.Textarea label="Ytterligere informasjon (valgfri)" name="fritekst" control={control} />
          <Dokumentliste behandlingID={behandlingID} dokumenter={pdfDokumenter} validateOnClick={() => trigger()} />
        </>
      )}
      <Mui.StegKnapper
        bekreftKnappProps={{
          loading: avslagPending,
          disabled: !redigerbart || !formState.isValid,
        }}
        bekreftTekst="Avslutt og send SED"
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

export default VurderingAvslaaUtpeking;
