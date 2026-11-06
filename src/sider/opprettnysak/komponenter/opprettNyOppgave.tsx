import { useWatch } from "react-hook-form";
import { KTObject } from "@navikt/melosys-kodeverk";
import MKV from "../../../melosyskodeverk";
import * as Forms from "../../../felleskomponenter/forms";
import * as Nav from "../../../navFrontend";
import { useEffect, useState } from "react";
import * as Api from "../../../services/api";
import "./opprettNyOppgave.less";

const { FRITEKST } = MKV.Koder.behandlinger.behandlingsaarsaktyper;

export function OpprettNyOppgave() {
  const [muligeBehandlingsårsaker, setMuligeBehandlingsårsaker] = useState<KTObject[]>([]);
  const [behandlingsaarsakType, valgtBehandlingstype] = useWatch({
    name: ["behandlingsaarsakType", "behandlingstype"],
  });

  useEffect(() => {
    if (valgtBehandlingstype) {
      Api.LovligeKombinasjoner.hentBehandlingsårsaktyper(valgtBehandlingstype).then(setMuligeBehandlingsårsaker);
    }
  }, [valgtBehandlingstype]);

  const labelTilÅrsak = (aarsak: KTObject) => {
    if (aarsak.kode === FRITEKST) {
      return `${aarsak.term} (Maks 25 tegn)`;
    }
    return aarsak.term || "";
  };

  return (
    <div className="opprettnyoppgave">
      <Forms.Datovelger
        name="mottaksdato"
        label={
          <Nav.BodyLong weight="semibold" size="small">
            Mottaksdato
          </Nav.BodyLong>
        }
      />
      <Forms.Select name="behandlingsaarsakType" label="Årsak" className="aarsakfelt">
        {muligeBehandlingsårsaker.map((aarsak: KTObject) => (
          <option key={aarsak.kode} value={aarsak.kode} label={labelTilÅrsak(aarsak)} />
        ))}
      </Forms.Select>
      {behandlingsaarsakType === FRITEKST && (
        <Forms.Input name="behandlingsaarsakFritekst" label="" className="aarsakfelt" maxLength={25} />
      )}
    </div>
  );
}
