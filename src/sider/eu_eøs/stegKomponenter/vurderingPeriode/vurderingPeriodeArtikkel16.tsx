import { ComponentProps, useEffect, useState } from "react";
import { useSelector } from "react-redux";

import { useDispatch } from "../../../../hooks";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { lovvalgsperioderOperations, lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { anmodningsperiodesvarSelectors } from "../../../../ducks/anmodningsperiodesvar";
import { hentLovvalgsperiode } from "../vurderingArtikkel16Vedtak/komponenter/utils";
import { VurderingPeriode, ValgtLovvalgsperiode } from "./vurderingPeriode";

type Props = Omit<ComponentProps<typeof VurderingPeriode>, "grunnperiode" | "lagrePeriode">;

/**
 * Periodesteget etter svar på anmodning om unntak. Backend oppretter lovvalgsperioden når svaret lagres, så den hentes
 * når steget åpnes. Perioden kan bare forkortes innenfor perioden fra svaret, og lagres direkte fordi stegvelgeren
 * ikke lagrer lovvalgsperioder etter at anmodningen er sendt.
 */
export function VurderingPeriodeArtikkel16(props: Props) {
  const { aktivtSteg } = props;
  const dispatch = useDispatch();
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const lovvalgsperioder = useSelector(lovvalgsperioderSelectors.LovvalgsperioderSelector);
  const anmodningsperiode = useSelector(anmodningsperioderSelectors.AnmodningsperiodeSelector);
  const anmodningsperiodesvar = useSelector(anmodningsperiodesvarSelectors.AnmodningsperiodesvarSelector);
  const [lovvalgsperiodeHentet, setLovvalgsperiodeHentet] = useState(false);

  useEffect(() => {
    if (!aktivtSteg) {
      setLovvalgsperiodeHentet(false);
      return undefined;
    }

    let avbrutt = false;
    Promise.resolve(dispatch(lovvalgsperioderOperations.hent(behandlingID))).finally(() => {
      if (!avbrutt) setLovvalgsperiodeHentet(true);
    });
    return () => {
      avbrutt = true;
    };
  }, [aktivtSteg, behandlingID]);

  if (!aktivtSteg || !lovvalgsperiodeHentet) return null;

  const lagrePeriode = ({ fomDato, tomDato }: ValgtLovvalgsperiode) =>
    dispatch(
      lovvalgsperioderOperations.send(
        behandlingID,
        lovvalgsperioder.map((lovvalgsperiode) => ({ ...lovvalgsperiode, fomDato, tomDato })),
      ),
    );

  return (
    <VurderingPeriode
      {...props}
      grunnperiode={hentLovvalgsperiode(anmodningsperiodesvar, anmodningsperiode)}
      lagrePeriode={lagrePeriode}
    />
  );
}

export default VurderingPeriodeArtikkel16;
