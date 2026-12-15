import { useEffect, useState } from "react";
import { connect, ConnectedProps, useSelector } from "react-redux";
import { RootState } from "AppTypes";

import MKV, { MKVUtils } from "../../melosyskodeverk";
import * as Nav from "../../navFrontend";
import * as Utils from "../../utils";
import { skalViseIngenFlyt, skalViseFullmektigFørPeriodeOgLand } from "../../url";
import Sidemeny from "../sidemeny";

import { mottatteOpplysningerSelectors } from "../../ducks/mottatteOpplysninger";
import { behandlingerSelectors } from "../../ducks/behandlinger";
import { redigerbartSelectors } from "../../ducks/redigerbart";
import { menypanelSelectors } from "../../ducks/menypanel";
import { fagsakSelectors } from "../../ducks/fagsaker";
import { lovvalgsperioderSelectors } from "../../ducks/lovvalgsperioder";

import OppdaterRegisteropplysninger from "./oppdaterRegisteropplysninger";
import { LinkGroupsFactory } from "./linkgroups";
import "./menypanel.less";
import { useFeatureToggle } from "../../featuretoggle";
import { MELOSYS_PENSJONIST, MELOSYS_PENSJONIST_EØS } from "../../featuretoggle/toggleNavn";
import { useVisPeriodeOgTrygdeavgiftForArtikkel13 } from "../../sider/eu_eøs/saksbehandling/stegMap/artikkel13Flyt";
import { useVisFakturainformasjonForArtikkel12 } from "../../sider/eu_eøs/saksbehandling/stegMap/artikkel12Flyt";
import { useVisFakturainformasjonForNorgeUtpekt } from "../../sider/eu_eøs/vurderutpeking/norgeUtpektFlyt";
import { useVisTrygdeavgiftForArtikkel16 } from "../../sider/eu_eøs/saksbehandling/stegMap/artikkel16Flyt";

const { SØKNAD_A1_UTSENDTE_ARBEIDSTAKERE_EØS } = MKV.Koder.mottatteopplysningertyper;

const mapStateToProps = (state: RootState) => ({
  sakstype: fagsakSelectors.SakstypeKodeSelector(state),
  sakstema: fagsakSelectors.SakstemaKodeSelector(state),
  behandlingstema: behandlingerSelectors.BehandlingstemaKodeSelector(state),
  behandlingstype: behandlingerSelectors.BehandlingstypeKodeSelector(state),
  sisteOpplysningerHentetDato: behandlingerSelectors.SisteOpplysningerHentetDatoSelector(state),
  mottatteOpplysningerType: mottatteOpplysningerSelectors.MottatteOpplysningerTypeSelector(state),
  menypanel: menypanelSelectors.MenypanelSelector(state),
  redigerbart: redigerbartSelectors.PanelerRedigerbartSelector(state),
  // Fullmektig er en aktør på fagsaken, ikke en del av søknaden som A001 bygger på, og låses derfor ikke av panel-reglene.
  fullmektigRedigerbart: redigerbartSelectors.RedigerbartSelector(state),
});

const connector = connect(mapStateToProps);
type PropsFromRedux = ConnectedProps<typeof connector>;

type MenypanelProps = PropsFromRedux & {
  lagreSoknadOgOppfriskSaksopplysninger: (inkluderSiste5aar?: boolean) => void;
  visOppdaterRegisteropplysninger?: boolean;
};

export function Menypanel({
  sisteOpplysningerHentetDato,
  mottatteOpplysningerType,
  sakstype,
  sakstema,
  behandlingstema,
  behandlingstype,
  menypanel,
  redigerbart,
  fullmektigRedigerbart,
  lagreSoknadOgOppfriskSaksopplysninger,
  visOppdaterRegisteropplysninger = true,
}: MenypanelProps) {
  const [[activeGroupIndex, activeLinkIndex], setActive] = useState<[number, number]>([0, 0]);
  const [endreFokus, setEndreFokus] = useState(false);
  const erPensjonistToggleEnabled = useFeatureToggle(MELOSYS_PENSJONIST);
  const erPensjonistEØSToggleEnabled = useFeatureToggle(MELOSYS_PENSJONIST_EØS);
  const lovvalgsland = useSelector(lovvalgsperioderSelectors.LovvalgslandSelector);
  const visFakturainformasjonForArtikkel13 =
    useVisPeriodeOgTrygdeavgiftForArtikkel13() && lovvalgsland === MKV.Koder.landkoder.NO;
  const visFakturainformasjonForArtikkel12 = useVisFakturainformasjonForArtikkel12();
  const visFakturainformasjonForNorgeUtpekt = useVisFakturainformasjonForNorgeUtpekt();
  const visFakturainformasjonForArtikkel16 = useVisTrygdeavgiftForArtikkel16();

  const visMottatteOpplysningerData = !(
    MKVUtils.erBehandlingAvSed(sakstype, behandlingstema) &&
    behandlingstema !== MKV.Koder.behandlinger.behandlingstema.BESLUTNING_LOVVALG_NORGE
  );

  const contentProps = {
    visArbeidsforholdRolleEtiketter: mottatteOpplysningerType === SØKNAD_A1_UTSENDTE_ARBEIDSTAKERE_EØS,
    visMottatteOpplysningerData,
    behandlingstema,
    redigerbart,
    fullmektigRedigerbart,
    lagreSoknadOgOppfriskSaksopplysninger,
    endreFokus,
  };
  const visMenypanel =
    (sakstype === MKV.Koder.sakstyper.EU_EOS &&
      behandlingstema !== MKV.Koder.behandlinger.behandlingstema.PENSJONIST &&
      behandlingstema !== MKV.Koder.behandlinger.behandlingstema.A1_ANMODNING_OM_UNNTAK_PAPIR &&
      behandlingstema !== MKV.Koder.behandlinger.behandlingstema.IKKE_YRKESAKTIV) ||
    menypanel?.synlig ||
    skalViseIngenFlyt(
      sakstype,
      sakstema,
      behandlingstema,
      behandlingstype,
      erPensjonistToggleEnabled,
      erPensjonistEØSToggleEnabled,
    );

  const linkGroupsWithContent = LinkGroupsFactory.createLinkGroups({
    sakstype,
    behandlingstema,
    behandlingstype,
    contentProps,
    mottatteOpplysningerType,
    sakstema,
    kunFullmektig: !visMenypanel && skalViseFullmektigFørPeriodeOgLand(behandlingstema),
    erPensjonistToggleEnabled,
    erPensjonistEØSToggleEnabled,
    visFakturainformasjonForArtikkel13,
    visFakturainformasjonForArtikkel12,
    visFakturainformasjonForNorgeUtpekt,
    visFakturainformasjonForArtikkel16,
  });

  const linkGroups = linkGroupsWithContent.map((linkGroup, groupIndex) => ({
    label: linkGroup.label,
    links: linkGroup.links.map((link, linkIndex) => ({
      label: link.label,
      active: groupIndex === activeGroupIndex && linkIndex === activeLinkIndex,
    })),
  }));

  const activeLink =
    linkGroupsWithContent.length !== 0 ? linkGroupsWithContent[activeGroupIndex].links[activeLinkIndex] : null;

  useEffect(() => {
    if (endreFokus && activeLink) {
      Utils.navigasjon.flyttFokusTilHtmlElementFraId(activeLink.label);
      setEndreFokus(false);
    }
  }, [activeLink]);

  const handleClick = (groupIndex: number, linkIndex: number) => {
    setActive([groupIndex, linkIndex]);
    setEndreFokus(true);
  };

  const { ÅRSAVREGNING } = MKV.Koder.behandlinger.behandlingstyper;
  const erÅrsavregning = behandlingstype === ÅRSAVREGNING;

  if (!visMenypanel && !skalViseFullmektigFørPeriodeOgLand(behandlingstema)) return null;

  return (
    <>
      {visOppdaterRegisteropplysninger && redigerbart && !erÅrsavregning && (
        <OppdaterRegisteropplysninger
          sistOppdatert={Utils.dato.formatterDatoTilNorsk(sisteOpplysningerHentetDato)}
          oppdaterRegisteropplysninger={lagreSoknadOgOppfriskSaksopplysninger}
          sakstype={sakstype}
        />
      )}
      <div className="menypanel">
        <Nav.Column xs="3" className="utenPadding">
          <Sidemeny heading="Opplysninger" linkGroups={linkGroups} onClick={handleClick} />
        </Nav.Column>
        <Nav.Column xs="9" className="utenPadding menypanel__inhold">
          <aside>
            <div className="panel" id={activeLink?.label}>
              {activeLink?.content || <div />}
            </div>
          </aside>
        </Nav.Column>
      </div>
    </>
  );
}

export default connector(Menypanel);
