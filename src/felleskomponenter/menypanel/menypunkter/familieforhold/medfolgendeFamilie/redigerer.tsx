import { useEffect, useRef, useState } from "react";

import * as KV from "../../../../../kodeverk";
import * as Nav from "../../../../../navFrontend";
import * as reduxFelt from "../../../../skjema";
import * as Utils from "../../../../../utils";
import * as Ikoner from "../../../../../resources/images";

import * as Mui from "../../../../ui";

import { EnRedigeringsknappListeRedigerer } from "../../editerbartElementListe";
import { normalizeDate } from "../../../../../utils/normalisering";
import { hentSammensattNavn } from "../../../../../graphql/navn";

import "./redigerer.less";

function Redigerer({
  felt: Skjema = reduxFelt,
  redigerbart,
  overordnetFeltNavn,
  slett,
  settVerdi,
  verdier,
}: EnRedigeringsknappListeRedigerer<KV.Form.MedfolgendeFamilie>) {
  const [disableNavnInput, setDisableNavnInput] = useState(false);
  const [visNavnSpinner, setVisNavnSpinner] = useState(false);
  const oppslag = useRef(0);
  const settVerdiRef = useRef(settVerdi);
  useEffect(() => {
    settVerdiRef.current = settVerdi;
  }, [settVerdi]);

  const hentNavn = async (idNummer: string) => {
    const nummer = ++oppslag.current;
    setVisNavnSpinner(false);
    if (Utils.person.erGyldigFnr(idNummer) || Utils.person.erGyldigDnr(idNummer)) {
      setVisNavnSpinner(true);
      setDisableNavnInput(true);

      try {
        const sammensattNavn = await hentSammensattNavn(idNummer);
        if (nummer === oppslag.current) settVerdiRef.current("navn", sammensattNavn);
      } catch (e) {
        if (nummer === oppslag.current) setDisableNavnInput(false);
      }

      if (nummer === oppslag.current) setVisNavnSpinner(false);
    }
  };

  const idNummerChangeHandler = async (ident: string) => {
    setDisableNavnInput(false);
    hentNavn(ident);
  };

  useEffect(() => {
    if (verdier.fnr) {
      hentNavn(verdier.fnr.toString());
    }
    return () => {
      oppslag.current++;
    };
  }, []);

  useEffect(() => {
    const fnr = verdier.fnr;
    if (!fnr) return;
    const timer = setTimeout(() => settVerdiRef.current("fnr", normalizeDate(fnr)), 800);
    return () => clearTimeout(timer);
  }, [verdier.fnr]);

  return (
    <Nav.Row className="medfolgende-familie__redigerer">
      <Nav.Column xs="5">
        <Skjema.FellesInputFnrDnrOrgnrSaksnr
          label="F.nr./d-nr./fødselsdato"
          feltNavn={`${overordnetFeltNavn}.fnr`}
          disabled={!redigerbart}
          onChange={idNummerChangeHandler}
        />
      </Nav.Column>
      <Nav.Column xs="5">
        <Skjema.Input
          label="Fullt navn"
          feltNavn={`${overordnetFeltNavn}.navn`}
          disabled={!redigerbart || disableNavnInput}
        />
        {visNavnSpinner && <Nav.Loader className="navn-spinner" />}
      </Nav.Column>
      <Nav.Column xs="2" className="slett__symbol">
        <Mui.IkonKnapp ariaLabel="Slett barn" ikon={Ikoner.Bin} onClick={slett} />
      </Nav.Column>
    </Nav.Row>
  );
}

export default Redigerer;
